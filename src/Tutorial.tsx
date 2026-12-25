import { useId, useRef, useState } from 'react'
import { BookOpen, Check, ChevronDown, Copy, X } from 'lucide-react'
import type { Section } from './model'

const demoBrief =
  'Build a responsive website for our bakery. Include a product catalog and a contact form. We might need online payments. We will send the logo on Friday. We would like to launch soon.'
const demoReply =
  'Yes, online payments are required using Stripe.\nThe launch deadline is March 9, 2027.\nAlex will give final approval after reviewing the site.'

type Page = Section | 'create'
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
  projectId,
  onUseExample,
  disabled = false,
}: {
  page: Page
  projectId?: string
  onUseExample?: (text: string) => void
  disabled?: boolean
}) {
  const tip = tips[page] ?? tips.requirements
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
          <h3>{tip.title}</h3>
          <p>{tip.text}</p>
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
