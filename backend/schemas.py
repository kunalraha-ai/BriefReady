from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
)

RequirementStatus = Literal["Confirmed", "Unclear", "Missing"]
MaterialStatus = Literal["Promised", "Received", "Reviewed", "Missing"]


def require_text(value: str) -> str:
    if not value.strip():
        raise ValueError("Enter some text first.")
    return value


Nonblank = Annotated[
    str, StringConstraints(max_length=16000), AfterValidator(require_text)
]
LineNumber = Annotated[int, Field(gt=0)]
Label = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
Question = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Brief(StrictModel):
    name: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=90, pattern=r"^[^\r\n]+$"
        ),
    ]
    client: Annotated[
        str,
        StringConstraints(strip_whitespace=True, max_length=80, pattern=r"^[^\r\n]*$"),
    ] = ""
    brief: Nonblank


class Requirement(StrictModel):
    id: Annotated[str, StringConstraints(pattern=r"^REQ-[0-9]{3,9}$")]
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ]
    status: RequirementStatus
    evidence: Annotated[str, StringConstraints(max_length=16000)]
    question: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
    answer: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=16000)
    ] = ""


class Material(StrictModel):
    id: str
    name: str
    status: MaterialStatus
    note: str


class Analysis(StrictModel):
    requirements: list[Requirement]
    materials: list[Material]
    engine: str


class CreateRequest(StrictModel):
    action: Literal["create"]
    brief: Brief


class MatchRequest(StrictModel):
    action: Literal["match"]
    text: Annotated[Nonblank, StringConstraints(strip_whitespace=True, min_length=1)]
    questions: Annotated[list[Requirement], Field(max_length=300)]


class MatchResult(StrictModel):
    answers: dict[str, str]
    engine: str


class UnclearFinding(StrictModel):
    line: LineNumber
    question: Question


class MissingFinding(StrictModel):
    title: Label
    question: Question


class MaterialFinding(StrictModel):
    line: LineNumber
    name: Label


class Findings(StrictModel):
    clear: list[LineNumber]
    unclear: list[UnclearFinding]
    missing: Annotated[list[MissingFinding], Field(max_length=4)]
    materials: list[MaterialFinding]


class Mapping(StrictModel):
    question: LineNumber
    line: LineNumber


class Mappings(StrictModel):
    matches: list[Mapping]


ai_request = TypeAdapter(
    Annotated[CreateRequest | MatchRequest, Field(discriminator="action")]
)
