import type { Material, Requirement } from './model'

// Rules fallback. Keep source excerpts intact and separate inferred gaps from client statements.
const date =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may\s+\d|\d+\s+may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|asap|soon|urgent(?:ly)?|\d+\s+(?:business\s+)?(?:days?|weeks?|months?)|(?:next|this)\s+(?:week|month|quarter|year)|\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4})\b/i
const timeline =
  /\b(?:deadline|launch|go live|go-live|due date|delivery date|deliver by|timeline|timeframe|target date|release date|ready by|turnaround)\b/i
const budget = /\b(?:budget|costs?|pricing cap|quote|inr|usd|eur|gbp|dollars?|rupees?)\b|[$£€₹]\s*\d/i
const style =
  /\b(?:beautiful|clean|sleek|elegant|aesthetic|premium|visual style|modern|bold|luxury|cool|look and feel|stylish|professional|eye-catching|minimal(?:ist)?|fresh|design direction)\b/i
const signoff =
  /\b(?:approv(?:e[ds]?|al|er|ing)|acceptance|sign[ -]?off|final review|final say|decision[ -]?maker)\b/i
const uncertain =
  /\b(?:maybe|might|may (?:want|need|be|include|require|have|consider|change|ask|add)|perhaps|possibly|potentially|ideally|probably|hopefully|unclear|not sure|unsure|if possible|if feasible|thinking (?:of|about)|would be (?:good|nice)|depending on|or|etc|optional|simple|easy|intuitive|user[ -]friendly|fast|flexible|something like|similar to|roughly|around|tentative(?:ly)?|soon|asap|urgent(?:ly)?|later|eventually|sometime|early|late|(?:next|this) (?:week|month|quarter|year)|a few|some|not (?:final|confirmed|decided)|haven['’]t (?:settled|decided|confirmed)|tbc)\b|\?/i
const absent =
  /\b(?:tbd|missing|no [\w -]{1,40} yet|to be (?:decided|defined|determined)|not (?:yet )?(?:provided|available|received|ready)|(?:don['’]t|do not|doesn['’]t|does not) have|yet to (?:provide|send|receive))\b/i

const assets: [string, RegExp][] = [
  ['Logo', /\b(?:logos?|wordmarks?)\b/i],
  [
    'Brand guidelines',
    /\b(?:brand (?:guide(?:lines?)?|book|manual|kit|assets)|style guide|branding files)\b/i,
  ],
  [
    'Copy',
    /\b(?:copy(?:writing)?|(?:page|website|site|final|written) content|text content|product descriptions?)\b/i,
  ],
  ['Screenshots', /\bscreenshots?\b/i],
  ['Images', /\b(?:photos?|photographs?|photography|images?|pictures?|headshots?)\b/i],
  ['Video', /\b(?:videos?|footage)\b/i],
  ['Design files', /\b(?:figma|wireframes?|mockups?|design files?|design systems?)\b/i],
  ['Product catalog', /\b(?:product (?:list|catalog(?:ue)?|data|feed|sheet)|inventory file|csv)\b/i],
  ['Templates', /\btemplates?\b/i],
  ['Color profile', /\bcolou?r profiles?\b/i],
  ['Menu', /\b(?:menus?|price list)\b/i],
  ['Fonts', /\b(?:typefaces?|fonts?)\b/i],
  [
    'Access',
    /\b(?:credentials|logins?|(?:hosting|domain|admin|api|account|repository|cms) access|access details)\b/i,
  ],
  ['API documentation', /\bapi (?:docs?|documentation|specs?)\b/i],
  ['Testimonials', /\btestimonials?\b/i],
]

const handoff =
  /\b(?:provide|supply|share|send|deliver|upload|supplied|provided|sent|attached|shared|uploaded|coming|forthcoming|to follow|on the way|from (?:us|the client)|we (?:have|own)|our team|in[- ]house)\b/i
const received =
  /\b(?:received|sent|already (?:supplied|provided|shared|uploaded)|have (?:provided|shared|uploaded)|attached|enclosed|have been (?:shared|provided|uploaded))\b/i
const content =
  /\b(?:assets?|content|materials?|branding|copy(?:writing)?|logos?|photos?|images?|text|photography|videos?|files?)\b/i

function materialStatus(source: string): Material['status'] {
  if (absent.test(source) || /\b(?:no|not|haven['’]t|won['’]t|can['’]t|might|maybe)\b/i.test(source))
    return 'Missing'
  if (/\breviewed\b/i.test(source)) return 'Reviewed'
  if (received.test(source)) return 'Received'
  if (handoff.test(source)) return 'Promised'
  return 'Missing'
}

function findAssets(source: string): string[] {
  const names = assets.filter(([, pattern]) => pattern.test(source)).map(([name]) => name)
  if (!names.length && /\bcontent\b/i.test(source)) names.push('Content')
  if (!names.length && /\b(?:assets|materials)\b/i.test(source)) names.push('Assets')
  return names
}

function segments(text: string) {
  return text
    .replace(/(?:^|\n)(?:thanks|cheers|kind regards|best(?: regards)?)[,! .]*\r?\n[\p{L} '-]+\s*$/iu, '')
    .split(/\r?\n+|(?<=[.!?])\s+|;\s*/u)
    .map((s) =>
      s
        .trim()
        .replace(/^(?:[-*•–—]\s*|\d{1,3}[.)]\s+)/, '')
        .trim(),
    )
    .filter(
      (s) =>
        !/^(?:\d{1,3}[.)]|(?:here(?: is|['’]s) the )?(?:brief|requirements|features|scope|pages):)$/i.test(s),
    )
    .filter(
      (s) =>
        s &&
        !/^(?:(?:hi|hey|hello|dear)(?:\s+[\p{L}’-]+){0,2}|thanks(?: so much)?|thank you|cheers|regards|best(?: regards)?)[,! .]*$/iu.test(
          s,
        ),
    )
}

function summarize(source: string) {
  const label =
    source
      .replace(/^(?:hi|hey|hello)(?:\s+[\p{L}’-]+)?[!,]\s*/iu, '')
      .replace(
        /^(?:(?:we|i)(?:['’]d| would| might| may)? (?:need|want|like)(?: to (?:build|create|have|make))?|(?:please|maybe) (?:add|include|build|create)|it (?:should|must) (?:have|include)|(?:can|could) you (?:add|include|build|create))\s+/i,
        '',
      )
      .replace(/^(?:a|an)\s+/i, '')
      .replace(/[.,!?]+$/, '')
      .trim()
      .replace(/^(?:this|it) by /i, 'Delivery by ')
      .replace(/^to (?:launch|redesign|build|add)\b/i, (s) => s.slice(3))
      .replace(/ would be nice(?: but optional)?$/i, '') || source
  const title = /^[a-z][A-Z]/.test(label) ? label : label.charAt(0).toUpperCase() + label.slice(1)
  return title.length > 100 ? title.slice(0, 97).replace(/\s+\S*$/, '') + '…' : title
}

// Only split a list into individual findings if it has a clear introducing phrase.
// Every item keeps the entire source clause as evidence, including any qualifiers.
function titlesFor(source: string): string[] {
  const match =
    source.match(
      /^(.*?)\b(?:include[sd]?|including|features?:|pages?:|should have|must have|with):?\s+(.+)/i,
    ) || source.match(/^(we|it|i) (?:needs?|wants?)\s+(.+)/i)
  if (!match || uncertain.test(source) || absent.test(source) || handoff.test(source))
    return [summarize(source)]
  const body = match[2].replace(/[.!]$/, '')
  const parts = body.split(/,\s*(?:and\s+)?|\s+(?:and|plus)\s+/i)
  if (parts.length < 2 || parts.some((p) => !p || p.length > 55 || /^\d+$/.test(p)))
    return [summarize(source)]
  const prefix = match[1].trim()
  if (/\b(?:website|site|app|dashboard|platform|store|portal|page|shop|product|redesign)\b/i.test(prefix))
    parts.unshift(prefix)
  else if (prefix && !/^(?:please|we|i|it|it should|it must|this|this should)$/i.test(prefix))
    return [summarize(source)]
  return parts.map(summarize)
}

function gapQuestion(title: string, source: string) {
  if (timeline.test(source) || (/\b(?:asap|soon|urgent(?:ly)?)\b/i.test(source) && !handoff.test(source)))
    return 'What date should we target for launch, and is that deadline fixed?'
  if (budget.test(source)) return 'What budget range should we work within?'
  if (signoff.test(source)) return 'Who will give final approval, and what will they check?'
  const materials = findAssets(source)
  if (materials.length && (handoff.test(source) || absent.test(source))) {
    const items = materials
      .join(', ')
      .toLowerCase()
      .replace(/, ([^,]+)$/, ' and $1')
    return `Who will send the ${items}, and on what date?`
  }
  if (style.test(source))
    return 'Could you share a reference for the visual style and tell us what you like about it?'
  if (/\b(?:payments?|checkout|stripe|paypal|razorpay)\b/i.test(source))
    return 'Should we take payments online at launch? If so, which payment provider should we use?'
  if (/\b(?:bookings?|reservations?|scheduling|appointments?)\b/i.test(source))
    return 'How should customers book, and how should each reservation be confirmed?'
  if (/\b(?:simple|basic) (?:site|website|app|page|web app)\b/i.test(source))
    return 'Which pages and features are essential for the first release?'
  if (/\b(?:optional|maybe|might|perhaps|would be nice)\b/i.test(source))
    return `Should we include “${title}” in the first release? If so, what should it cover?`
  return `Could you clarify what you mean by “${title}”?`
}

export function analyzeBrief(text: string): { requirements: Requirement[]; materials: Material[] } {
  const requirements: Requirement[] = []
  const materials: Material[] = []
  const seen = new Set<string>()
  const id = (prefix: string, index: number) => prefix + '-' + String(index + 1).padStart(3, '0')
  function add(title: string, status: Requirement['status'], evidence: string, question: string) {
    const key = title.toLowerCase() + '\n' + evidence
    if (seen.has(key)) return
    seen.add(key)
    requirements.push({ id: id('REQ', requirements.length), title, status, evidence, question })
  }
  let hasTimeline = false
  let hasOwner = false
  const clauses = segments(text).flatMap((line) =>
    line.split(
      /(?:,\s*(?:(?:and|but|plus)\s+)?|\s+(?:and|but|plus)\s+)(?=(?:we\b|i\b|maybe\b|perhaps\b|ideally\b|no\b|(?:the )?(?:budget|deadline|timeline|launch date)\s*[:\-]|(?:the )?(?:copy|logo|photos|images) (?:is|are|will)\b))/i,
    ),
  )
  for (const excerpt of clauses) {
    const source = excerpt.trim()
    if (
      !source ||
      /^(?:hi|hey|hello)(?:\s+[\p{L}’-]+)?$|^(?:(?:hey|hi|hello),? )?how are you\?$/iu.test(source)
    )
      continue
    const items = findAssets(source)
    const assetStatement =
      items.length > 0 &&
      (handoff.test(source) ||
        absent.test(source) ||
        received.test(source) ||
        /\breviewed\b/i.test(source) ||
        /\b(?:my|our|existing) (?:logo|copy|images?|photos?|content|assets?)\b/i.test(source))
    if (assetStatement) {
      const status = materialStatus(source)
      for (const name of items) {
        const existing = materials.find((m) => m.name === name)
        if (existing) Object.assign(existing, { status, note: source })
        else materials.push({ id: id('MAT', materials.length), name, status, note: source })
      }
    }
    if (timeline.test(source) || (!assetStatement && !handoff.test(source) && date.test(source)))
      hasTimeline = true
    if (
      assetStatement ||
      (content.test(source) && /\b(?:responsible|handle|write|produce|create|prepare|supply)\b/i.test(source))
    )
      hasOwner = true
    const wording = /\b(?:no|without|exclude)\b/i.test(source) ? source.replace(/\bor\b/gi, '') : source
    const status = absent.test(source)
      ? 'Missing'
      : uncertain.test(wording) || style.test(wording)
        ? 'Unclear'
        : 'Confirmed'
    for (const title of titlesFor(source))
      add(title, status, source, status === 'Confirmed' ? '' : gapQuestion(title, source))
  }
  if (!requirements.length) return { requirements, materials }
  if (
    requirements.length === 1 &&
    !/\b(?:with|include|featur(?:e|ing)|for|must|should|allow|enable|using|that|to)\b/i.test(text)
  ) {
    add(
      'Core deliverables',
      'Missing',
      '',
      'Which features or deliverables are essential for the first release?',
    )
  }
  if (!hasTimeline) add('Launch date', 'Missing', '', 'What date should we target for launch?')
  if (
    !hasOwner &&
    /\b(?:website|site|app|page|store|shop|brand|campaign|brochure|portfolio|content|assets|blog|redesign)\b/i.test(
      text,
    )
  ) {
    add(
      'Content and assets',
      'Missing',
      '',
      'Who will supply the text and visual assets, and when will they be ready?',
    )
  }
  if (!signoff.test(text))
    add('Final approval', 'Missing', '', 'Who will review the finished work and give final approval?')
  return { requirements, materials }
}

export function draftEmail(name: string, client: string, requirements: Requirement[]): string {
  const open = requirements.filter((r) => r.status !== 'Confirmed')
  const greeting = client.trim() ? `Hi ${client.trim()},` : 'Hi there,'
  const intro = `Thanks for sharing the ${name.trim() || 'project'} brief.`
  const questions = open.map((r, i) => `${i + 1}. ${r.question.trim() || gapQuestion(r.title, r.title)}`)
  if (!questions.length)
    return `${greeting}\n\n${intro} We have no outstanding questions. Could you confirm that the current scope is ready for approval?\n\nThank you!`
  return [
    greeting,
    `${intro} Before we finalize the scope, could you clarify ${open.length === 1 ? 'one point' : 'the following points'}?`,
    questions.join('\n\n'),
    'A short reply using the same numbers would be helpful. Thank you!',
  ].join('\n\n')
}

const topics = [
  [timeline, date],
  [budget],
  [signoff],
  [style],
  [content],
  [/\b(?:bookings?|reservations?|scheduling|appointments?|calendly)\b/i],
  [/\b(?:payments?|checkout|stripe|paypal|razorpay)\b/i],
  [/\b(?:cms|platform|shopify|wordpress|webflow|squarespace)\b/i],
  [/\b(?:login|sign[ -]?in|authentication|accounts?|oauth)\b/i],
  [/\b(?:features?|deliverables?|pages?|screens?)\b/i],
]

function keywords(text: string) {
  const words = text.toLowerCase().match(/[\p{L}]{3,}/gu) || []
  return new Set(
    words
      .filter(
        (w) =>
          !/^(?:this|that|the|what|should|when|where|how|your|you|who|and|are|will|for|could|our|please|have|would|like|about|into|itself|does|from|need|can|first|with|release|include|yes|not|some|any|want|one|which|them|there|may|ready|final|they|project|before|scope|also|has|its|more|but|use|using|plan|many|much|thanks|thank|great|sounds)$/.test(
            w,
          ),
      )
      .map((w) => w.replace(/s$/, '')),
  )
}

// Suggestions never update requirements by themselves. Prefer explicit references,
// then use unique topic matches. Ties stay unassigned for manual review.
export function suggestAnswers(text: string, open: Requirement[]): Record<string, string> {
  const answers: Record<string, string> = {}
  const questions = open.filter((r) => r.status !== 'Confirmed')
  if (!text.trim() || !questions.length) return answers
  const markers: RegExpMatchArray[] = []
  for (const m of Array.from(
    text.matchAll(
      /(?:^|\s)(?:\[?REQ[\s_-]*(\d{1,5})\]?(?:[ \t]*[:.)\-–—])?|(?:Q\s*|#|\()?(\d{1,2})[.):\-–—])(?=\s|$)/gi,
    ),
  )) {
    const before = text.slice(Math.max(0, m.index - 40), m.index)
    const afterMonth = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/i.test(before)
    const lineStart = /(?:^|\n)[ \t]*$/.test(before) || m[0].startsWith('\n')
    // Do not treat 'February 27.' or 'We need 3.' as a numbered response.
    const inSequence = Number(m[2]) === markers.length + 1 && (markers.length || before.trim().endsWith(':'))
    if (m[1] || lineStart || /^\s*(?:Q|#)/i.test(m[0]) || (!afterMonth && inSequence)) markers.push(m)
  }
  if (markers.length) {
    markers.forEach((m, i) => {
      const req = m[1]
        ? questions.find((q) => Number(q.id.match(/\d+$/)?.[0]) === Number(m[1]))
        : questions[Number(m[2]) - 1]
      const answer = text.slice((m.index || 0) + m[0].length, markers[i + 1]?.index).trim()
      if (req && answer) answers[req.id] = answer
    })
    return answers
  }
  const lines = segments(text)
  if (questions.length === 1 && lines.length === 1 && /^(?:yes|no|correct|confirmed)\b/i.test(lines[0]))
    return { [questions[0].id]: lines[0] }
  const candidates = questions.map((r) => {
    const label = r.title + ' ' + r.question
    const titleThemes = topics.filter((patterns) => patterns.some((p) => p.test(r.title)))
    const themes = titleThemes.length
      ? titleThemes
      : topics.filter((patterns) => patterns.some((p) => p.test(label)))
    return { id: r.id, words: keywords(label), themes }
  })
  for (const line of lines) {
    const words = keywords(line)
    const ranked = candidates
      .map(({ id, words: labels, themes }) => {
        let score = themes.filter((patterns) => patterns.some((p) => p.test(line))).length * 2
        words.forEach((w) => {
          if (labels.has(w)) score++
        })
        return { id, score }
      })
      .sort((a, b) => b.score - a.score)
    const best = ranked[0]
    if (best.score > (ranked[1]?.score || 0))
      answers[best.id] = [answers[best.id], line].filter(Boolean).join('\n')
  }
  return answers
}
