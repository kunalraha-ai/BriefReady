import { useId, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, ChevronDown, Copy, X } from 'lucide-react'
import { pathFor, type Section } from './model'
import './bakeryTutorial.css'

export const demoBrief =
  'Build a responsive website for our bakery. Include a product catalog and a contact form. We might need online payments. We will send the logo on Friday. We would like to launch soon.'
const demoReply =
  'Yes, online payments are required using Stripe.\nThe launch deadline is March 9, 2027.\nAlex will give final approval after reviewing the site.'

export const isBakeryBrief = (brief: string) => brief.trim() === demoBrief

type Page = Section | 'create'
type GuideStep = { page: Page; label: string; title: string; action: string; lookFor: string }
const walkthrough: readonly GuideStep[] = [
  { page: 'create', label: 'Client brief', title: 'Meet Alex, your bakery client',
    action: 'Read the sample brief below, then select Analyze brief. You’ll use Alex’s reply and a partially built bakery website to check what was promised against what was delivered.',
    lookFor: 'This creates a real project in this browser. Nothing is emailed and you don’t need to bring any files.' },
  { page: 'requirements', label: 'Requirements', title: 'Separate the order from the open questions',
    action: 'Open a requirement and compare its source quote with Alex’s words. The catalog and contact form are requested; “might need online payments” is not a decision yet.',
    lookFor: 'If catalog and contact form share one row, you can edit it and add a separate requirement, quoting Alex in Decision notes. This lets you check the two features independently later.' },
  { page: 'email', label: 'Clarification email', title: 'Ask what “soon” means',
    action: 'Read the draft as Alex would. Does it ask whether to take payments, when to launch, and who signs off? Edit the draft if needed. Select Save to history if you want to keep the draft; no need to email anyone.',
    lookFor: 'You’re looking for three decisions, not a new project brief. Continue to Replies for Alex’s sample answer.' },
  { page: 'replies', label: 'Replies', title: 'Match Alex’s answer to the right question',
    action: 'Select Use demo reply, then Match answers. Check each suggestion: Stripe belongs with payments, March 9, 2027 with launch, and Alex with final review. Use Apply answers to save the matches you agree with.',
    lookFor: 'Fill a missed match from Alex’s own words, not a guess. Leave unrelated fields blank. If nothing is open, Save reply just records the message.' },
  { page: 'materials', label: 'Materials', title: 'A promised logo is not a delivered file',
    action: 'Find the logo and read its note: Alex said it would arrive Friday. Keep it Promised. If it wasn’t extracted, use Add material to record the logo, status and source note.',
    lookFor: 'No logo is supplied with this walkthrough. Received means the file actually arrived; Reviewed means someone checked it.' },
  { page: 'scope', label: 'Scope approval', title: 'Keep the agreement separate from the handoff',
    action: 'Review the confirmed requirements and the still-pending logo. To practice recording a scope snapshot, select Approve scope v1 (or the current version), enter “Tutorial only: agreed scope; logo pending”, then Confirm approval.',
    lookFor: 'If approval is blocked, inspect the open questions first. Only confirm answers the brief or reply supports. You can still verify the current draft without approving it.' },
  { page: 'verification', label: 'Code verification', title: 'Put the bakery handoff to the test',
    action: 'Choose ZIP archive. Drag the bakery-sample.zip folder along the arrow into the drop zone, or click or tap the folder. BriefReady reads the bundled project right here; no download or file picker is needed.',
    lookFor: 'The handoff has a responsive product catalog, but no working contact form or Stripe checkout. Open the catalog row and check index.html near line 19; compare it with the contact and payment rows. A text match is a lead, not proof. Ask for the missing implementations, then rescan a revised ZIP.' },
  { page: 'history', label: 'History', title: 'Trace a decision back to Alex',
    action: 'Open the original brief and the saved reply in History. Compare “might need online payments” with Alex’s Stripe decision. If you approved a scope version, look for its event too.',
    lookFor: 'History records project decisions. The source scan is temporary, so don’t expect the ZIP or its code excerpts in the timeline.' },
  { page: 'checklist', label: 'Checklist', title: 'Take the scope checklist with you',
    action: 'Review the Markdown and select Download checklist.md. Check the agreed features, decisions and outstanding logo. The checklist is the scope record, not a certificate that the code passed.',
    lookFor: 'You’re done when you can explain the difference: the catalog is present, the contact form and payments still need implementation, and Alex hasn’t supplied the logo.' },
]
const tips: Record<Page, { title: string; text: string; example?: { label: string; text: string } }> = {
  create: {
    title: 'Start with a client request',
    text: 'Name the project, paste the email and select Analyze brief.',
    example: { label: 'Demo client email', text: demoBrief },
  },
  requirements: {
    title: 'Review the requirements',
    text: 'Open a requirement to check the client’s wording. Use Clarification email to ask about any gaps.',
  },
  email: {
    title: 'Ask the client for clarification',
    text: 'Edit the draft and copy it into your email app. When the client responds, open Replies.',
  },
  replies: {
    title: 'Resolve open questions',
    text: 'Paste the reply and select Match answers. You can check each match before saving.',
    example: { label: 'Demo client reply', text: demoReply },
  },
  materials: {
    title: 'Check the materials',
    text: 'Mark each client file as Received when it arrives and Reviewed once you’ve checked it.',
  },
  scope: {
    title: 'Approve the project scope',
    text: 'Confirm every requirement, record approval and download the checklist for this version.',
  },
  verification: {
    title: 'Compare the agreed scope with the code',
    text: 'Choose a source, then inspect the file and line references for each requirement. A source match is a review lead, not proof the feature works.',
  },
  history: {
    title: 'Review project decisions',
    text: 'Open an event to read the original message, review an edit or check what changed between versions.',
  },
  checklist: {
    title: 'Export your project checklist',
    text: 'Check the Markdown below, then download checklist.md to share the scope and supporting evidence.',
  },
}

export function TutorialTip({
  page,
  bakery = false,
  projectId,
  onUseExample,
  disabled = false,
}: {
  page: Page
  bakery?: boolean
  projectId?: string
  onUseExample?: (text: string) => void
  disabled?: boolean
}) {
  const tip = tips[page] ?? tips.requirements
  const index = walkthrough.findIndex((step) => step.page === page)
  const step = bakery ? walkthrough[index] : undefined
  const next = walkthrough[index + 1]
  const key = projectId ? 'briefready:page-guide:' + projectId + ':' + page : undefined
  const [visible, setVisible] = useState(() => {
    try {
      return !key || sessionStorage.getItem(key) !== 'dismissed'
    } catch {
      return true
    }
  })
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  function changeVisibility(show: boolean) {
    setVisible(show)
    try {
      if (key) {
        if (show) sessionStorage.removeItem(key)
        else sessionStorage.setItem(key, 'dismissed')
      }
    } catch {
      /* The guide also works without browser storage. */
    }
  }
  async function copy() {
    if (!tip.example) return
    try {
      await navigator.clipboard.writeText(tip.example.text)
      setCopied(true)
      setManual(false)
    } catch {
      field.current?.focus()
      field.current?.select()
      setManual(true)
    }
  }

  if (!visible)
    return (
      <button type="button" className="page-guide-reopen" onClick={() => changeVisibility(true)}>
        <BookOpen size={14} /> Show page guide
      </button>
    )
  return (
    <aside className="page-guide" aria-label="Page guide">
      <div className="page-guide-main">
        <span className="page-guide-icon">
          <BookOpen size={18} />
        </span>
        <div className="page-guide-content">
          {step && <div className="bakery-kicker">Bakery walkthrough <span>·</span> {index + 1} of {walkthrough.length}</div>}
          <h3>{step?.title ?? tip.title}</h3>
          <p>{step?.action ?? tip.text}</p>
          {step && <p className="bakery-look">{step.lookFor}</p>}
          {step && (page === 'scope' || page === 'replies') && (
            <details className="bakery-followup">
              <summary>Still have open questions? See Alex’s fictional follow-up</summary>
              <p>For this exercise, use Replies to record only the answers that match your open questions:</p>
              <blockquote>“I’ll send the product names, prices and logo on Friday. Show the catalog on phones and desktops. The contact form should collect a name, email and message. For the first release, take one-off payments through Stripe; no accounts or subscriptions. I’ll check these features before signing off.”</blockquote>
              <p>If a different question is still unanswered, leave it open and scan the draft instead.</p>
            </details>
          )}
          {tip.example && (
            <div className="page-guide-actions">
              {onUseExample && (
                <button
                  type="button"
                  className="btn small guide-use"
                  disabled={disabled}
                  onClick={() => onUseExample(tip.example!.text)}
                >
                  {page === 'create' ? 'Use demo email' : 'Use demo reply'}
                </button>
              )}
              <button
                type="button"
                className="inline-link"
                aria-expanded={expanded}
                aria-controls={expanded ? id + '-example' : undefined}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? 'Hide example' : 'View example'}{' '}
                <ChevronDown size={14} className={expanded ? 'guide-chevron-up' : ''} />
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="icon-btn page-guide-close"
          aria-label="Dismiss page guide"
          onClick={() => changeVisibility(false)}
        >
          <X size={17} />
        </button>
      </div>
      {step && (
        <div className="bakery-trail">
          <details>
            <summary>Walkthrough map</summary>
            <ol>
              {walkthrough.map(({ page: target, label }) => (
                <li key={target} aria-current={target === page ? 'step' : undefined}>
                  {projectId && target !== 'create' && target !== page ? (
                    <a href={pathFor({ id: projectId }, target)} aria-label={'Tutorial step: ' + label}>{label}</a>
                  ) : <span>{label}</span>}
                </li>
              ))}
            </ol>
          </details>
          {projectId && (
            <div className="bakery-trail-links">
              {page === 'requirements' && (
                <a href={pathFor({ id: projectId }, 'verification')} className="bakery-shortcut">
                  Jump to the sample ZIP
                </a>
              )}
              {next && next.page !== 'create' && (
                <a href={pathFor({ id: projectId }, next.page)} className="bakery-next">
                  Next: {next.label} <ArrowRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      )}
      {expanded && tip.example && (
        <div id={id + '-example'} className="tutorial-example">
          <div className="between">
            <label htmlFor={id}>{tip.example.label}</label>
            <button type="button" className="btn small" onClick={copy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy text'}
            </button>
          </div>
          <textarea id={id} ref={field} readOnly rows={4} value={tip.example.text} spellCheck={false} />
          {manual && (
            <p className="helper" role="status">
              Text selected. Use your device’s copy command.
            </p>
          )}
        </div>
      )}
    </aside>
  )
}
