import json
import os
import unittest
from unittest.mock import patch

import httpx

from api.ai import app

BRIEF = (
    "Build a responsive website for our bakery. Include a product catalog and a contact form. "
    "We might need online payments. We will send the logo on Friday. We would like to launch soon."
)
REPLY = (
    "Yes, online payments are required using Stripe.\n"
    "The launch deadline is March 9, 2027.\n"
    "Alex will give final approval after reviewing the site."
)


class InferenceApiTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.api = httpx.AsyncClient(
            transport=httpx.ASGITransport(app), base_url="https://briefready.example"
        )
        self.addAsyncCleanup(self.api.aclose)
        env = patch.dict(
            os.environ,
            {
                "BRIEFREADY_LLM_PROVIDER": "",
                "GNANI_API_KEY": "",
                "GNANI_CHAT_URL": "",
                "GNANI_MODEL": "",
            },
        )
        env.start()
        self.addCleanup(env.stop)

    async def create(self, text=BRIEF):
        response = await self.api.post(
            "/api/ai",
            json={
                "action": "create",
                "brief": {"name": "Bakery", "client": "Alex", "brief": text},
            },
        )
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.headers["cache-control"], "no-store")
        return response.json()["project"]

    async def match(self, project, reply=REPLY):
        questions = [
            item for item in project["requirements"] if item["status"] != "Confirmed"
        ]
        response = await self.api.post(
            "/api/ai", json={"action": "match", "text": reply, "questions": questions}
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    async def test_rules_create_and_match_with_evidence(self):
        project = await self.create()
        self.assertEqual(project["engine"], "rules")
        self.assertEqual(project["scopeVersion"], 1)
        self.assertEqual(project["history"][0]["body"], BRIEF)
        self.assertEqual(len(project["requirements"]), 7)
        self.assertTrue(
            all(item["evidence"] in BRIEF for item in project["requirements"])
        )
        self.assertEqual(project["materials"][0]["status"], "Promised")
        result = await self.match(project)
        self.assertEqual(result["engine"], "rules")
        self.assertEqual(len(result["answers"]), 3)
        self.assertTrue(all(answer in REPLY for answer in result["answers"].values()))

    async def test_gnani_create_and_match(self):
        os.environ["GNANI_API_KEY"] = "fixture-key"
        requests = []

        def simulate(request):
            requests.append(request)
            self.assertEqual(
                str(request.url), "https://api.vachana.ai/v1/chat/completions"
            )
            self.assertEqual(request.headers["Authorization"], "Bearer fixture-key")
            payload = json.loads(request.content)
            self.assertFalse(payload["stream"])
            self.assertEqual(payload["model"], "evon-v3.5")
            self.assertEqual(payload["reasoning_effort"], "none")
            task = json.loads(payload["messages"][1]["content"])
            if "statements" in task:
                result = {
                    "clear": [item["line"] for item in task["statements"]],
                    "unclear": [],
                    "missing": [],
                    "materials": [],
                }
            else:
                result = {
                    "matches": [
                        {"question": question["number"], "line": index}
                        for index, question in enumerate(task["questions"], 1)
                    ]
                }
            return httpx.Response(
                200,
                json={
                    "choices": [
                        {
                            "finish_reason": "stop",
                            "message": {"content": json.dumps(result)},
                        },
                    ]
                },
            )

        client_class = httpx.AsyncClient
        with patch(
            "backend.gnani.AsyncClient",
            side_effect=lambda **kwargs: client_class(
                transport=httpx.MockTransport(simulate), **kwargs
            ),
        ):
            project = await self.create()
            self.assertEqual(project["engine"], "evon-v3.5")
            matched = await self.match(project)
            self.assertEqual(matched["engine"], "evon-v3.5")
            self.assertEqual(len(matched["answers"]), 3)
            self.assertEqual(len(requests), 2)
            self.assertEqual(
                (await self.match(project, "1. Use Stripe."))["engine"], "numbered"
            )
            self.assertEqual(len(requests), 2)

    async def test_unavailable_provider_uses_rules(self):
        os.environ["GNANI_API_KEY"] = "fixture-key"
        client_class = httpx.AsyncClient
        unavailable = httpx.MockTransport(lambda _: httpx.Response(503))
        with patch(
            "backend.gnani.AsyncClient",
            side_effect=lambda **kwargs: client_class(transport=unavailable, **kwargs),
        ):
            project = await self.create()
            self.assertEqual(project["engine"], "rules")
            self.assertEqual((await self.match(project))["engine"], "rules")

    async def test_request_validation(self):
        valid = {"action": "create", "brief": {"name": "Example", "brief": BRIEF}}
        self.assertEqual((await self.api.get("/api/ai")).status_code, 405)
        rejected = await self.api.post(
            "/api/ai", json=valid, headers={"Origin": "https://elsewhere.example"}
        )
        self.assertEqual(rejected.status_code, 403)
        allowed = await self.api.post(
            "/api/ai", json=valid, headers={"Origin": "https://briefready.example"}
        )
        self.assertEqual(allowed.status_code, 201)
        self.assertEqual(
            (await self.api.post("/api/ai", content="{}")).status_code, 415
        )
        oversized = await self.api.post(
            "/api/ai",
            content=b"x" * (1024 * 1024 + 1),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(oversized.status_code, 413)
        malformed = await self.api.post(
            "/api/ai", content=b"{", headers={"Content-Type": "application/json"}
        )
        self.assertEqual(malformed.status_code, 422)
        blank = await self.api.post(
            "/api/ai",
            json={"action": "create", "brief": {"name": "Example", "brief": " "}},
        )
        self.assertEqual(blank.status_code, 422)
