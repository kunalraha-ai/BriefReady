from time import time_ns
from uuid import uuid4

from .gnani import GnaniConfig
from .intelligence import extract
from .rules import item_id
from .schemas import Brief


class InvalidBrief(ValueError):
    """A readable validation error that the API can return to the user."""


async def create_project(data: Brief, config: GnaniConfig | None) -> dict:
    analysis = await extract(data.brief, config)
    if not analysis.requirements:
        raise InvalidBrief("Include a request or deliverable to start the review.")
    if len(analysis.requirements) > 300:
        raise InvalidBrief(
            "This brief has over 300 items. Split it into smaller projects and try again."
        )
    for index, item in enumerate(analysis.requirements):
        if (
            item.id != item_id("REQ", index)
            or (item.evidence and item.evidence not in data.brief)
            or (not item.evidence and item.status != "Missing")
            or (item.status != "Confirmed" and not item.question.strip())
        ):
            raise InvalidBrief(
                "Some findings could not be linked to the original brief. Try a more specific request."
            )

    # The browser keeps ownership of drafts. Check that initial questions fit its existing draft limit.
    questions = [
        item.question for item in analysis.requirements if item.status != "Confirmed"
    ]
    if questions:
        greeting = f"Hi {data.client}," if data.client else "Hi there,"
        count = "one point" if len(questions) == 1 else "the following points"
        body = "\n\n".join(
            [
                greeting,
                f"Thanks for sharing the {data.name} brief. Before we finalize the scope, could you clarify {count}?",
                "\n\n".join(
                    f"{index}. {question}"
                    for index, question in enumerate(questions, 1)
                ),
                "A short reply using the same numbers would be helpful. Thank you!",
            ]
        )
        if len(body.encode("utf-16-le")) // 2 > 60000:
            raise InvalidBrief(
                "Shorten the open questions so they fit in a single clarification email."
            )

    stamp = time_ns() // 1_000_000
    return {
        **data.model_dump(),
        **analysis.model_dump(exclude_unset=True),
        "id": str(uuid4()),
        "created": stamp,
        "updated": stamp,
        "icon": 0,
        "scopeVersion": 1,
        "history": [
            {
                "type": "brief",
                "title": "Original brief added",
                "body": data.brief,
                "at": stamp,
            }
        ],
        "approvals": [],
    }
