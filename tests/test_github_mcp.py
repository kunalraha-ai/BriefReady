"""End-to-end testing of our API with an in-memory GitHub MCP protocol peer. No tokens or network."""
import asyncio
import json
import unittest

import httpx

from api.github_scan import app
from backend import github_mcp as mcp


TOKEN = "github_pat_" + "testonly" * 5
AUTH = {"Authorization": "Bearer " + TOKEN}
SHA = "abcd" * 10
BODY = {"repository": "demo/example", "sha": SHA, "paths": ["src/view.tsx"]}


class TestReadOnlyMCP(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.events = []
        self.source = 'export function LoginButton() { return "Sign in" }'
        self.result_uri = None
        self.status = 200
        self.result_note = ""
        self.sse = False
        self.huge = False
        self.skip_resource = False
        self.no_file = False
        self.tamper_id = False
        self.headers_seen = []

        def respond(req):
            self.assertEqual(str(req.url), mcp.ENDPOINT)
            self.assertEqual(req.headers.get("Authorization"), AUTH["Authorization"])
            self.assertEqual(req.headers.get("X-MCP-Tools"), "get_file_contents")
            self.assertEqual(req.headers.get("X-MCP-Readonly"), "true")
            self.headers_seen.append(dict(req.headers))
            if req.method == "DELETE":
                self.events.append(("close", req.headers["mcp-session-id"]))
                return httpx.Response(204)
            rpc = json.loads(req.content)
            self.events.append((rpc["method"], rpc.get("params")))
            if self.status != 200:
                return httpx.Response(self.status, text="sensitive provider data: " + TOKEN)
            result = None
            if rpc["method"] == "initialize":
                return httpx.Response(200, headers={"Mcp-Session-Id": "fixture-session"}, json={
                    "jsonrpc": "2.0", "id": rpc["id"], "result": {"protocolVersion": "2025-06-18",
                    "serverInfo": {"name": "mock", "version": "test"}, "capabilities": {"tools": {}}}})
            self.assertEqual(req.headers["mcp-session-id"], "fixture-session")
            self.assertEqual(req.headers["mcp-protocol-version"], "2025-06-18")
            if rpc["method"] == "notifications/initialized":
                self.assertNotIn("id", rpc)
                return httpx.Response(202)
            self.assertEqual(rpc["method"], "tools/call")
            self.assertEqual(rpc["params"]["name"], "get_file_contents")
            args = rpc["params"]["arguments"]
            self.assertEqual(set(args), {"owner", "repo", "sha", "path"})
            self.assertEqual(args["sha"], SHA)
            self.assertEqual((args["owner"], args["repo"]), ("demo", "example"))
            uri = self.result_uri or f"repo://demo/example/sha/{SHA}/contents/{args['path']}"
            result = {"content": [{"type": "text", "text": self.result_note}], "isError": self.no_file}
            if not self.skip_resource:
                result["content"].append({"type": "resource", "resource": {"mimeType": "text/plain",
                                         "uri": uri, "text": self.source}})
            payload = {"jsonrpc": "2.0", "id": 999 if self.tamper_id else rpc["id"], "result": result}
            if self.huge:
                payload["padding"] = "a" * mcp.MAX_RPC_BYTES
            if self.sse:
                events = ": keepalive\r\n\r\nevent: message\r\ndata: " + json.dumps({"jsonrpc": "2.0", "method": "notifications/progress"}) + "\r\n\r\n"
                events += "event: message\r\ndata: " + json.dumps(payload) + "\r\n\r\n"
                return httpx.Response(200, headers={"Content-Type": "text/event-stream"}, content=events.encode())
            return httpx.Response(200, json=payload)

        async def fixture_client():
            async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
                yield client

        app.dependency_overrides[mcp.get_http_client] = fixture_client
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="https://briefready.test")

    async def asyncTearDown(self):
        await self.api.aclose()
        app.dependency_overrides.clear()

    async def scan(self, data=None, extra_headers=None):
        return await self.api.post("/api/github_scan", json=BODY if data is None else data, headers=AUTH | (extra_headers or {}))

    async def test_handshake_read_and_close_over_http(self):
        r = await self.scan()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers["cache-control"], "no-store")
        self.assertEqual(r.json()["evidence"], [{"path": "src/view.tsx", "line": 1, "text": self.source}])
        self.assertEqual(r.json()["summary"]["label"], "demo/example@abcdabcd")
        self.assertEqual([v[0] for v in self.events], ["initialize", "notifications/initialized", "tools/call", "close"])
        self.assertNotIn(TOKEN, r.text)
        self.assertEqual(r.json()["summary"]["filesScanned"], 1)

    async def test_sse_ignores_progress_and_keepalive(self):
        self.sse = True
        self.assertEqual((await self.scan()).json()["summary"]["filesScanned"], 1)

    async def test_multiple_separate_files_only(self):
        r = await self.scan(BODY | {"paths": ["src/view.tsx", "src/service.py"]})
        self.assertEqual(r.json()["summary"]["filesScanned"], 2)
        self.assertEqual([e["path"] for e in r.json()["evidence"]], ["src/view.tsx", "src/service.py"])

    async def test_absent_classic_or_expired_credential(self):
        for auth in ["", "Bearer ghp_anything", "not a token"]:
            self.assertEqual((await self.scan(extra_headers={"Authorization": auth})).status_code, 401)
        self.assertEqual(self.events, [])
        for code in (401, 403, 429):
            self.status = code
            r = await self.scan()
            self.assertEqual(r.status_code, code)
            self.assertNotIn(TOKEN, r.text)
            self.assertNotIn("sensitive provider", r.text)

    async def test_no_cross_origin_or_unencrypted_token_forwarding(self):
        self.assertEqual((await self.scan(extra_headers={"Origin": "https://different.test"})).status_code, 403)
        self.assertEqual((await self.scan(extra_headers={"Sec-Fetch-Site": "cross-site"})).status_code, 403)
        r = await self.api.post("http://briefready.test/api/github_scan", headers=AUTH, json=BODY)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(self.events, [])

    async def test_only_known_read_request_shape_and_pinned_immutable_repo(self):
        for change in [{"tool": "create_or_update_file"}, {"endpoint": "https://example.test"}, {"repository": "*/*"},
                       {"paths": [".env"]}, {"paths": ["other/../app.py"]}, {"paths": ["secrets/key.py"]},
                       {"paths": ["src/app.ts"] * 9}, {"sha": "main"}, {"paths": ["src/"]}, {"paths": ["src/app.ts"] * 2}]:
            with self.subTest(change=change):
                self.assertEqual((await self.scan(BODY | change)).status_code, 422)
        self.assertEqual(self.events, [])

    async def test_wrong_repo_path_or_commit_yields_no_evidence(self):
        for uri in [f"repo://other/example/sha/{SHA}/contents/src/view.tsx",
                    f"repo://demo/example/sha/{'f'*40}/contents/src/view.tsx",
                    f"repo://demo/example/sha/{SHA}/contents/other/view.tsx"]:
            self.result_uri = uri
            d = (await self.scan()).json()
            self.assertEqual(d["evidence"], [])
            self.assertEqual(d["summary"]["filesSkipped"], 1)

    async def test_large_binary_sensitive_indirect_and_missing_files_are_skipped(self):
        for content in ["a" * (mcp.MAX_FILE_BYTES+1), "abc\x00zzz", 'api_key="not-a-real-key"']:
            self.source = content
            d = (await self.scan()).json()
            self.assertEqual(d["evidence"], [])
            self.assertEqual(d["summary"]["filesSkipped"], 1)
        self.source = "no issue"
        self.result_note = "Dereferenced target via symlink"
        self.assertEqual((await self.scan()).json()["evidence"], [])
        self.result_note = ""
        self.no_file = True
        self.assertEqual((await self.scan()).json()["evidence"], [])
        self.no_file = False
        self.skip_resource = True
        self.assertEqual((await self.scan()).json()["evidence"], [])

    async def test_request_and_transport_limits(self):
        r = await self.api.post("/api/github_scan", headers=AUTH | {"Content-Type": "application/json"}, content=b" " * 4097)
        self.assertEqual(r.status_code, 413)
        self.assertEqual(self.events, [])
        self.huge = True
        self.assertEqual((await self.scan()).json()["summary"]["filesSkipped"], 1)

    async def test_source_budgets_preserve_real_line_numbers(self):
        self.source = "\n" + "\n".join(["aa"]*720)
        d = (await self.scan(BODY | {"paths": ["src/view.tsx", "src/two.py"]})).json()
        self.assertEqual(len(d["evidence"]), 600)
        self.assertEqual(d["evidence"][0]["line"], 2)
        self.assertTrue(d["summary"]["truncated"])
        self.assertEqual(d["summary"]["filesSkipped"], 1)
        self.source = "z"*201
        d = (await self.scan()).json()
        self.assertEqual(len(d["evidence"][0]["text"]), 200)
        self.assertTrue(d["summary"]["truncated"])

    async def test_unexpected_rpc_id_and_redirect_never_trusted(self):
        self.tamper_id = True
        self.assertEqual((await self.scan()).status_code, 502)
        self.tamper_id = False
        self.status = 307
        self.assertEqual((await self.scan()).status_code, 502)

    async def test_parallel_and_repeated_scans(self):
        results = await asyncio.gather(self.scan(), self.scan(), self.scan())
        self.assertTrue(all(r.status_code == 200 for r in results))
        self.assertEqual([event[0] for event in self.events].count("initialize"), 3)
