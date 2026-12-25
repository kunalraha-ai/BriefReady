"""Conservative extraction and matching that work without an AI credential."""

import re

from . import patterns as rx
from .schemas import Analysis, Material, MaterialStatus, Requirement, RequirementStatus

ASSET_CLAUSE = re.compile(
    r"(?:(?<=\battached)|(?<=\breceived)|(?<=\bsupplied)|(?<=\benclosed)|(?<=\breviewed)|(?<=\bmissing)),\s*(?:but |and )?",
    re.IGNORECASE,
)
CONTENT_ONLY = re.compile(r"\bcontent\b", re.IGNORECASE)
GENERIC_ASSETS = re.compile(r"\b(?:assets|materials)\b", re.IGNORECASE)


def item_id(prefix: str, index: int) -> str:
    return f"{prefix}-{index + 1:03d}"


def statements(text: str) -> list[str]:
    return [
        line
        for part in rx.SPLIT_SENTENCES.split(text)
        if (line := part.strip()) and not rx.INSTRUCTION.search(line)
    ]


def segments(text: str) -> list[str]:
    lines = rx.SPLIT_SENTENCES.split(rx.STRIP_SIGNOFF.sub("", text))
    clean = (rx.STRIP_BULLET.sub("", line.strip()).strip() for line in lines)
    return [
        line
        for line in clean
        if line
        and not rx.LABEL_ONLY.fullmatch(line)
        and not rx.GREETING_ONLY.fullmatch(line)
    ]


def summarize(source: str) -> str:
    label = rx.INLINE_GREETING.sub("", source)
    label = rx.REQUEST_PREFIX.sub("", label)
    label = rx.ARTICLE_PREFIX.sub("", label)
    label = rx.PUNCTUATION.sub("", label).strip()
    label = rx.DELIVERY_PREFIX.sub("Delivery by ", label)
    label = rx.VERB_PREFIX.sub(lambda match: match[0][3:], label)
    label = rx.OPTIONAL_SUFFIX.sub("", label) or source
    title = label if rx.CAMEL_CASE.match(label) else label[:1].upper() + label[1:]
    return rx.SHORTEN_TITLE.sub("", title[:97]) + "…" if len(title) > 100 else title


def titles_for(source: str) -> list[str]:
    # List items share the original clause as evidence and keep any qualifiers.
    match = rx.LIST_INTRO.match(source) or rx.NEEDS_INTRO.match(source)
    if not match or any(
        pattern.search(source) for pattern in (rx.UNCERTAIN, rx.ABSENT, rx.HANDOFF)
    ):
        return [summarize(source)]
    parts = rx.SPLIT_LIST.split(rx.LIST_END.sub("", match[2]))
    if len(parts) < 2 or any(
        not part or len(part) > 55 or rx.NUMBER_ONLY.fullmatch(part) for part in parts
    ):
        return [summarize(source)]
    prefix = match[1].strip()
    if rx.SUBJECT_SHAPE.search(prefix):
        parts.insert(0, prefix)
    elif prefix and not rx.GENERIC_SUBJECT.fullmatch(prefix):
        return [summarize(source)]
    return [summarize(part) for part in parts]


def find_assets(source: str) -> list[str]:
    names = [name for name, pattern in rx.ASSETS if pattern.search(source)]
    if names:
        return names
    if CONTENT_ONLY.search(source):
        return ["Content"]
    return ["Assets"] if GENERIC_ASSETS.search(source) else []


def material_status(note: str) -> MaterialStatus:
    if rx.ASSET_MISSING.search(note):
        return "Missing"
    if rx.ASSET_FUTURE.search(note):
        return "Promised" if rx.ASSET_DELIVERY.search(note) else "Missing"
    if rx.ASSET_REQUIRED.search(note):
        return "Missing"
    if rx.ASSET_REVIEWED.search(note):
        return "Reviewed"
    if rx.ASSET_RECEIVED.search(note):
        return "Received"
    return "Promised" if rx.ASSET_PROMISED.search(note) else "Missing"


def gap_question(title: str, source: str) -> str:
    if rx.TIMELINE.search(source) or (
        rx.RUSH.search(source) and not rx.HANDOFF.search(source)
    ):
        return "What date should we target for launch, and is that deadline fixed?"
    if rx.BUDGET.search(source):
        return "What budget range should we work within?"
    if rx.SIGNOFF.search(source):
        return "Who will give final approval, and what will they check?"
    materials = find_assets(source)
    if materials and (rx.HANDOFF.search(source) or rx.ABSENT.search(source)):
        names = rx.MATERIAL_JOIN.sub(r" and \1", ", ".join(materials).lower())
        return f"Who will send the {names}, and on what date?"
    if rx.STYLE.search(source):
        return "Could you share a reference for the visual style and tell us what you like about it?"
    if rx.PAYMENTS.search(source):
        return "Should we take payments online at launch? If so, which payment provider should we use?"
    if rx.BOOKINGS.search(source):
        return (
            "How should customers book, and how should each reservation be confirmed?"
        )
    if rx.BASIC.search(source):
        return "Which pages and features are essential for the first release?"
    if rx.OPTIONAL.search(source):
        return f"Should we include “{title}” in the first release? If so, what should it cover?"
    return f"Could you clarify what you mean by “{title}”?"


def analyze_brief(brief: str) -> Analysis:
    text = "\n".join(
        clause for line in statements(brief) for clause in ASSET_CLAUSE.split(line)
    )
    requirements: list[Requirement] = []
    material_by_name: dict[str, Material] = {}
    seen: set[tuple[str, str]] = set()
    has_timeline = False
    has_owner = False

    def add(
        title: str, status: RequirementStatus, evidence: str, question: str
    ) -> None:
        key = (title.lower(), evidence)
        if key not in seen:
            seen.add(key)
            requirements.append(
                Requirement(
                    id=item_id("REQ", len(requirements)),
                    title=title,
                    status=status,
                    evidence=evidence,
                    question=question[:1000],
                )
            )

    for line in segments(text):
        for excerpt in rx.SPLIT_ALTERNATIVE.split(line):
            source = excerpt.strip()
            if not source or rx.EMPTY_GREETING.search(source):
                continue
            assets = find_assets(source)
            asset_statement = bool(assets) and any(
                pattern.search(source)
                for pattern in (
                    rx.HANDOFF,
                    rx.ABSENT,
                    rx.RECEIVED,
                    rx.REVIEWED,
                    rx.OWNED_CONTENT,
                )
            )
            if asset_statement:
                for name in assets:
                    previous = material_by_name.get(name)
                    material_by_name[name] = Material(
                        id=previous.id
                        if previous
                        else item_id("MAT", len(material_by_name)),
                        name=name,
                        status=material_status(source),
                        note=source[:2000],
                    )
            has_timeline |= bool(
                rx.TIMELINE.search(source)
                or (
                    not asset_statement
                    and not rx.HANDOFF.search(source)
                    and rx.DATE.search(source)
                )
            )
            has_owner |= bool(
                asset_statement
                or (rx.CONTENT.search(source) and rx.CONTENT_OWNER.search(source))
            )
            wording = (
                rx.SPLIT_OR.sub("", source) if rx.EXCLUDE.search(source) else source
            )
            status: RequirementStatus = "Confirmed"
            if rx.ABSENT.search(source):
                status = "Missing"
            elif rx.UNCERTAIN.search(wording) or rx.STYLE.search(wording):
                status = "Unclear"
            for title in titles_for(source):
                add(
                    title,
                    status,
                    source,
                    "" if status == "Confirmed" else gap_question(title, source),
                )

    if requirements:
        if len(requirements) == 1 and not rx.DETAIL_WORDS.search(text):
            add(
                "Core deliverables",
                "Missing",
                "",
                "Which features or deliverables are essential for the first release?",
            )
        if not has_timeline:
            add("Launch date", "Missing", "", "What date should we target for launch?")
        if not has_owner and rx.CONTENT_PROJECT.search(text):
            add(
                "Content and assets",
                "Missing",
                "",
                "Who will supply the text and visual assets, and when will they be ready?",
            )
        if not rx.SIGNOFF.search(text):
            add(
                "Final approval",
                "Missing",
                "",
                "Who will review the finished work and give final approval?",
            )
    return Analysis(
        requirements=requirements,
        materials=list(material_by_name.values()),
        engine="rules",
    )


def _numbered_answers(text: str, questions: list[Requirement]) -> dict[str, str] | None:
    markers: list[re.Match[str]] = []
    for match in rx.REFERENCE.finditer(text):
        before = text[max(0, match.start() - 40) : match.start()]
        line_start = rx.LINE_START.search(before) or match[0].startswith("\n")
        in_sequence = (
            match[2]
            and int(match[2]) == len(markers) + 1
            and (markers or before.rstrip().endswith(":"))
        )
        if (
            match[1]
            or line_start
            or rx.INLINE_REFERENCE.match(match[0])
            or (not rx.MONTH_END.search(before) and in_sequence)
        ):
            markers.append(match)
    if not markers:
        return None
    by_number = {int(item.id[4:]): item for item in questions}
    answers: dict[str, str] = {}
    for index, marker in enumerate(markers):
        if marker[1]:
            requirement = by_number.get(int(marker[1]))
        else:
            position = int(marker[2])
            requirement = (
                questions[position - 1] if 1 <= position <= len(questions) else None
            )
        end = markers[index + 1].start() if index + 1 < len(markers) else len(text)
        answer = text[marker.end() : end].strip()
        if requirement and answer:
            answers[requirement.id] = answer
    return answers


def _keywords(text: str) -> set[str]:
    return {
        rx.PLURAL.sub("", word)
        for word in rx.WORD.findall(text.lower())
        if not rx.STOPWORD.fullmatch(word)
    }


def suggest_answers(text: str, questions: list[Requirement]) -> dict[str, str]:
    if not text.strip() or not questions:
        return {}
    numbered = _numbered_answers(text, questions)
    if numbered is not None:
        return numbered
    lines = segments(text)
    if len(questions) == len(lines) == 1 and rx.SINGLE_ANSWER.match(lines[0]):
        return {questions[0].id: lines[0]}

    def themes(label: str) -> set[int]:
        return {
            i
            for i, patterns in enumerate(rx.TOPICS)
            if any(pattern.search(label) for pattern in patterns)
        }

    candidates = [
        (item.id, _keywords(label), themes(item.title) or themes(label))
        for item in questions
        for label in [f"{item.title} {item.question}"]
    ]
    answers: dict[str, list[str]] = {}
    for line in lines:
        words, line_themes = _keywords(line), themes(line)
        ranked = sorted(
            (
                (2 * len(line_themes & topics) + len(words & labels), identifier)
                for identifier, labels, topics in candidates
            ),
            reverse=True,
        )
        score, identifier = ranked[0]
        if score > (ranked[1][0] if len(ranked) > 1 else 0):
            answers.setdefault(identifier, []).append(line)
    return {identifier: "\n".join(parts) for identifier, parts in answers.items()}
