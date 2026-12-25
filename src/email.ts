import type { Requirement } from './model'

const timeline =
  /\b(?:deadline|launch|go live|go-live|due date|delivery date|deliver by|timeline|timeframe|target date|release date|ready by|turnaround)\b/i
const budget = /\b(?:budget|costs?|pricing cap|quote|inr|usd|eur|gbp|dollars?|rupees?)\b|[$£€₹]\s*\d/i
const style =
  /\b(?:beautiful|clean|sleek|elegant|aesthetic|premium|visual style|modern|bold|luxury|cool|look and feel|stylish|professional|eye-catching|minimal(?:ist)?|fresh|design direction)\b/i
const signoff =
  /\b(?:approv(?:e[ds]?|al|er|ing)|acceptance|sign[ -]?off|final review|final say|decision[ -]?maker)\b/i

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

function findAssets(source: string): string[] {
  const names = assets.filter(([, pattern]) => pattern.test(source)).map(([name]) => name)
  if (!names.length && /\bcontent\b/i.test(source)) names.push('Content')
  if (!names.length && /\b(?:assets|materials)\b/i.test(source)) names.push('Assets')
  return names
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
