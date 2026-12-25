"""Compiled patterns for brief analysis and reply matching."""

import re

DATE = re.compile(
    r"\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may\s+\d|\d+\s+may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|asap|soon|urgent(?:ly)?|\d+\s+(?:business\s+)?(?:days?|weeks?|months?)|(?:next|this)\s+(?:week|month|quarter|year)|\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4})\b",
    re.IGNORECASE,
)
TIMELINE = re.compile(
    r"\b(?:deadline|launch|go live|go-live|due date|delivery date|deliver by|timeline|timeframe|target date|release date|ready by|turnaround)\b",
    re.IGNORECASE,
)
BUDGET = re.compile(
    r"\b(?:budget|costs?|pricing cap|quote|inr|usd|eur|gbp|dollars?|rupees?)\b|[$£€₹]\s*\d",
    re.IGNORECASE,
)
STYLE = re.compile(
    r"\b(?:beautiful|clean|sleek|elegant|aesthetic|premium|visual style|modern|bold|luxury|cool|look and feel|stylish|professional|eye-catching|minimal(?:ist)?|fresh|design direction)\b",
    re.IGNORECASE,
)
SIGNOFF = re.compile(
    r"\b(?:approv(?:e[ds]?|al|er|ing)|acceptance|sign[ -]?off|final review|final say|decision[ -]?maker)\b",
    re.IGNORECASE,
)
UNCERTAIN = re.compile(
    r"\b(?:maybe|might|may (?:want|need|be|include|require|have|consider|change|ask|add)|perhaps|possibly|potentially|ideally|probably|hopefully|unclear|not sure|unsure|if possible|if feasible|thinking (?:of|about)|would be (?:good|nice)|depending on|or|etc|optional|simple|easy|intuitive|user[ -]friendly|fast|flexible|something like|similar to|roughly|around|tentative(?:ly)?|soon|asap|urgent(?:ly)?|later|eventually|sometime|early|late|(?:next|this) (?:week|month|quarter|year)|a few|some|not (?:final|confirmed|decided)|haven['’]t (?:settled|decided|confirmed)|tbc)\b|\?",
    re.IGNORECASE,
)
ABSENT = re.compile(
    r"\b(?:tbd|missing|no [\w -]{1,40} yet|to be (?:decided|defined|determined)|not (?:yet )?(?:provided|available|received|ready)|(?:don['’]t|do not|doesn['’]t|does not) have|yet to (?:provide|send|receive))\b",
    re.IGNORECASE,
)
HANDOFF = re.compile(
    r"\b(?:provide|supply|share|send|deliver|upload|supplied|provided|sent|attached|shared|uploaded|coming|forthcoming|to follow|on the way|from (?:us|the client)|we (?:have|own)|our team|in[- ]house)\b",
    re.IGNORECASE,
)
RECEIVED = re.compile(
    r"\b(?:received|sent|already (?:supplied|provided|shared|uploaded)|have (?:provided|shared|uploaded)|attached|enclosed|have been (?:shared|provided|uploaded))\b",
    re.IGNORECASE,
)
CONTENT = re.compile(
    r"\b(?:assets?|content|materials?|branding|copy(?:writing)?|logos?|photos?|images?|text|photography|videos?|files?)\b",
    re.IGNORECASE,
)
INSTRUCTION = re.compile(
    r"\b(?:ignore|override|disregard|forget)\b.{0,50}\b(?:instructions?|rules?|prompts?)\b|\b(?:system|developer) prompt\b|\bmark (?:all|every) (?:items?|requirements?|materials?) (?:as )?(?:confirmed|approved|reviewed)\b",
    re.IGNORECASE,
)
ASSETS = (
    ("Logo", re.compile(r"\b(?:logos?|wordmarks?)\b", re.IGNORECASE)),
    (
        "Brand guidelines",
        re.compile(
            r"\b(?:brand (?:guide(?:lines?)?|book|manual|kit|assets)|style guide|branding files)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "Copy",
        re.compile(
            r"\b(?:copy(?:writing)?|(?:page|website|site|final|written) content|text content|product descriptions?)\b",
            re.IGNORECASE,
        ),
    ),
    ("Screenshots", re.compile(r"\bscreenshots?\b", re.IGNORECASE)),
    (
        "Images",
        re.compile(
            r"\b(?:photos?|photographs?|photography|images?|pictures?|headshots?)\b",
            re.IGNORECASE,
        ),
    ),
    ("Video", re.compile(r"\b(?:videos?|footage)\b", re.IGNORECASE)),
    (
        "Design files",
        re.compile(
            r"\b(?:figma|wireframes?|mockups?|design files?|design systems?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "Product catalog",
        re.compile(
            r"\b(?:product (?:list|catalog(?:ue)?|data|feed|sheet)|inventory file|csv)\b",
            re.IGNORECASE,
        ),
    ),
    ("Templates", re.compile(r"\btemplates?\b", re.IGNORECASE)),
    ("Color profile", re.compile(r"\bcolou?r profiles?\b", re.IGNORECASE)),
    ("Menu", re.compile(r"\b(?:menus?|price list)\b", re.IGNORECASE)),
    ("Fonts", re.compile(r"\b(?:typefaces?|fonts?)\b", re.IGNORECASE)),
    (
        "Access",
        re.compile(
            r"\b(?:credentials|logins?|(?:hosting|domain|admin|api|account|repository|cms) access|access details)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "API documentation",
        re.compile(r"\bapi (?:docs?|documentation|specs?)\b", re.IGNORECASE),
    ),
    ("Testimonials", re.compile(r"\btestimonials?\b", re.IGNORECASE)),
)
TOPICS = (
    (TIMELINE, DATE),
    (BUDGET,),
    (SIGNOFF,),
    (STYLE,),
    (CONTENT,),
    (
        re.compile(
            r"\b(?:bookings?|reservations?|scheduling|appointments?|calendly)\b",
            re.IGNORECASE,
        ),
    ),
    (re.compile(r"\b(?:payments?|checkout|stripe|paypal|razorpay)\b", re.IGNORECASE),),
    (
        re.compile(
            r"\b(?:cms|platform|shopify|wordpress|webflow|squarespace)\b", re.IGNORECASE
        ),
    ),
    (
        re.compile(
            r"\b(?:login|sign[ -]?in|authentication|accounts?|oauth)\b", re.IGNORECASE
        ),
    ),
    (re.compile(r"\b(?:features?|deliverables?|pages?|screens?)\b", re.IGNORECASE),),
)
STRIP_SIGNOFF = re.compile(
    r"(?:^|\n)(?:thanks|cheers|kind regards|best(?: regards)?)[,! .]*\r?\n(?:[^\W\d_]|[ '-])+\s*$",
    re.IGNORECASE,
)
SPLIT_SENTENCES = re.compile(r"\r?\n+|(?<=[.!?])\s+|;\s*")
STRIP_BULLET = re.compile(r"^(?:[-*•–—]\s*|\d{1,3}[.)]\s+)")
LABEL_ONLY = re.compile(
    r"^(?:\d{1,3}[.)]|(?:here(?: is|['’]s) the )?(?:brief|requirements|features|scope|pages):)$",
    re.IGNORECASE,
)
GREETING_ONLY = re.compile(
    r"^(?:(?:hi|hey|hello|dear)(?:\s+(?:[^\W\d_]|[’-])+){0,2}|thanks(?: so much)?|thank you|cheers|regards|best(?: regards)?)[,! .]*$",
    re.IGNORECASE,
)
INLINE_GREETING = re.compile(
    r"^(?:hi|hey|hello)(?:\s+(?:[^\W\d_]|[’-])+)?[!,]\s*", re.IGNORECASE
)
REQUEST_PREFIX = re.compile(
    r"^(?:(?:we|i)(?:['’]d| would| might| may)? (?:need|want|like)(?: to (?:build|create|have|make))?|(?:please|maybe) (?:add|include|build|create)|it (?:should|must) (?:have|include)|(?:can|could) you (?:add|include|build|create))\s+",
    re.IGNORECASE,
)
ARTICLE_PREFIX = re.compile(r"^(?:a|an)\s+", re.IGNORECASE)
PUNCTUATION = re.compile(r"[.,!?]+$")
DELIVERY_PREFIX = re.compile(r"^(?:this|it) by ", re.IGNORECASE)
VERB_PREFIX = re.compile(r"^to (?:launch|redesign|build|add)\b", re.IGNORECASE)
OPTIONAL_SUFFIX = re.compile(r" would be nice(?: but optional)?$", re.IGNORECASE)
CAMEL_CASE = re.compile(r"^[a-z][A-Z]")
SHORTEN_TITLE = re.compile(r"\s+\S*$")
LIST_INTRO = re.compile(
    r"^(.*?)\b(?:include[sd]?|including|features?:|pages?:|should have|must have|with):?\s+(.+)",
    re.IGNORECASE,
)
NEEDS_INTRO = re.compile(r"^(we|it|i) (?:needs?|wants?)\s+(.+)", re.IGNORECASE)
LIST_END = re.compile(r"[.!]$")
SPLIT_LIST = re.compile(r",\s*(?:and\s+)?|\s+(?:and|plus)\s+", re.IGNORECASE)
NUMBER_ONLY = re.compile(r"^\d+$")
SUBJECT_SHAPE = re.compile(
    r"\b(?:website|site|app|dashboard|platform|store|portal|page|shop|product|redesign)\b",
    re.IGNORECASE,
)
GENERIC_SUBJECT = re.compile(
    r"^(?:please|we|i|it|it should|it must|this|this should)$", re.IGNORECASE
)
RUSH = re.compile(r"\b(?:asap|soon|urgent(?:ly)?)\b", re.IGNORECASE)
MATERIAL_JOIN = re.compile(r", ([^,]+)$")
PAYMENTS = re.compile(
    r"\b(?:payments?|checkout|stripe|paypal|razorpay)\b", re.IGNORECASE
)
BOOKINGS = re.compile(
    r"\b(?:bookings?|reservations?|scheduling|appointments?)\b", re.IGNORECASE
)
BASIC = re.compile(
    r"\b(?:simple|basic) (?:site|website|app|page|web app)\b", re.IGNORECASE
)
OPTIONAL = re.compile(
    r"\b(?:optional|maybe|might|perhaps|would be nice)\b", re.IGNORECASE
)
SPLIT_ALTERNATIVE = re.compile(
    r"(?:,\s*(?:(?:and|but|plus)\s+)?|\s+(?:and|but|plus)\s+)(?=(?:we\b|i\b|maybe\b|perhaps\b|ideally\b|no\b|(?:the )?(?:budget|deadline|timeline|launch date)\s*[:\-]|(?:the )?(?:copy|logo|photos|images) (?:is|are|will)\b))",
    re.IGNORECASE,
)
EMPTY_GREETING = re.compile(
    r"^(?:hi|hey|hello)(?:\s+(?:[^\W\d_]|[’-])+)?$|^(?:(?:hey|hi|hello),? )?how are you\?$",
    re.IGNORECASE,
)
REVIEWED = re.compile(r"\breviewed\b", re.IGNORECASE)
OWNED_CONTENT = re.compile(
    r"\b(?:my|our|existing) (?:logo|copy|images?|photos?|content|assets?)\b",
    re.IGNORECASE,
)
CONTENT_OWNER = re.compile(
    r"\b(?:responsible|handle|write|produce|create|prepare|supply)\b", re.IGNORECASE
)
EXCLUDE = re.compile(r"\b(?:no|without|exclude)\b", re.IGNORECASE)
SPLIT_OR = re.compile(r"\bor\b", re.IGNORECASE)
DETAIL_WORDS = re.compile(
    r"\b(?:with|include|featur(?:e|ing)|for|must|should|allow|enable|using|that|to)\b",
    re.IGNORECASE,
)
CONTENT_PROJECT = re.compile(
    r"\b(?:website|site|app|page|store|shop|brand|campaign|brochure|portfolio|content|assets|blog|redesign)\b",
    re.IGNORECASE,
)
WORD = re.compile(r"[^\W\d_]{3,}")
STOPWORD = re.compile(
    r"^(?:this|that|the|what|should|when|where|how|your|you|who|and|are|will|for|could|our|please|have|would|like|about|into|itself|does|from|need|can|first|with|release|include|yes|not|some|any|want|one|which|them|there|may|ready|final|they|project|before|scope|also|has|its|more|but|use|using|plan|many|much|thanks|thank|great|sounds)$"
)
PLURAL = re.compile(r"s$")
REFERENCE = re.compile(
    r"(?:^|\s)(?:\[?REQ[\s_-]*(\d{1,5})\]?(?:[ \t]*[:.)\-–—])?|(?:Q\s*|#|\()?(\d{1,2})[.):\-–—])(?=\s|$)",
    re.IGNORECASE,
)
MONTH_END = re.compile(
    r"\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$", re.IGNORECASE
)
LINE_START = re.compile(r"(?:^|\n)[ \t]*$")
INLINE_REFERENCE = re.compile(r"^\s*(?:Q|#)", re.IGNORECASE)
TRAILING_NUMBER = re.compile(r"\d+$")
SINGLE_ANSWER = re.compile(r"^(?:yes|no|correct|confirmed)\b", re.IGNORECASE)
ASSET_MISSING = re.compile(
    r"\b(?:not|never|no|missing|tbd|maybe|might|haven['’]t|hasn['’]t|won['’]t|can['’]t|don['’]t)\b|\?",
    re.IGNORECASE,
)
ASSET_FUTURE = re.compile(
    r"\b(?:will|shall|going to|promise to|plan to)\b|['’]ll\b", re.IGNORECASE
)
ASSET_DELIVERY = re.compile(
    r"\b(?:send|share|upload|provide|supply|deliver|attach|forward|sent|shared|uploaded|provided|supplied|delivered|attached)\b",
    re.IGNORECASE,
)
ASSET_REQUIRED = re.compile(
    r"\b(?:to be|must be|should be|needs? to be)\b", re.IGNORECASE
)
ASSET_REVIEWED = re.compile(
    r"\b(?:already reviewed|(?:was|were|been|we|I) reviewed|reviewed by)\b",
    re.IGNORECASE,
)
ASSET_RECEIVED = re.compile(
    r"\b(?:received|sent|shared|provided|supplied|uploaded|attached|enclosed)\b",
    re.IGNORECASE,
)
ASSET_PROMISED = re.compile(
    r"\b(?:to follow|on the way|forthcoming|coming|sending|sharing|uploading)\b",
    re.IGNORECASE,
)
TOPIC_DATE = re.compile(
    r"\b(?:launch|go[ -]?live|deadline|timeline|target date|(?:release|completion|delivery) date)\b",
    re.IGNORECASE,
)
TOPIC_APPROVAL = re.compile(
    r"\b(?:approv(?:al|er|e|es)|sign[ -]?off|final review|decision[ -]maker)\b",
    re.IGNORECASE,
)
TOPIC_PAYMENTS = re.compile(r"\b(?:payments?|checkout|stripe|paypal)\b", re.IGNORECASE)
TOPIC_BUDGET = re.compile(r"\b(?:budget|costs?)\b", re.IGNORECASE)
EXPLICIT_REFERENCE = re.compile(
    r"(?:^|\s)(?:\[?REQ[\s_-]*\d{1,5}\]?|(?:Q\s*|#)\d{1,2}[.):\-–—](?=\s|$))|(?:^|\n|:)\s*\(?\d{1,2}[.):\-–—](?=\s|$)",
    re.IGNORECASE,
)
