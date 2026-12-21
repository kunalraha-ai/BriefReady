import { useId, useRef, useState } from 'react'
import { BookOpen, Check, ChevronDown, Copy, X } from 'lucide-react'
import type { Section } from './model'

const demoBrief = 'Build a responsive website for our bakery. Include a product catalog and a contact form. We might need online payments. We will send the logo on Friday. We would like to launch soon.'
const demoReply = 'Yes, online payments are required using Stripe.\nThe launch deadline is March 9, 2027.\nAlex will give final approval after reviewing the site.'

type Page = Section | 'create'
const tips: Record<Page, { title: string; text: string; example?: { label: string; text: string } }> = {
  create: {
    title: 'Start with a client request',
    text: 'Enter a project name and paste the original email. Select Analyze brief to extract requirements.',
    example: { label: 'Demo client email', text: demoBrief },
  },
  requirements: {
    title: 'Review the requirements',
    text: 'Open a requirement to check its source evidence. Review unclear and missing details, then open Clarification email.',
  },
  email: {
    title: 'Ask the client for clarification',
    text: 'Review the generated questions, edit the draft, and copy or save it. Then open Replies to process the client’s response.',
  },
  replies: {
    title: 'Resolve open questions',
    text: 'Paste the client’s reply, select Match answers, review the suggested matches and apply the answers.',
    example: { label: 'Demo client reply', text: demoReply },
  },
  materials: {
    title: 'Check the materials',
    text: 'Update client assets as they arrive and are reviewed. For the bakery demo, move the logo from Promised to Received, then Reviewed. Continue to Scope approval.',
  },
  scope: {
    title: 'Approve the project scope',
    text: 'Resolve remaining questions, review the scope and confirm its version. Download the checklist to share the approved requirements.',
  },
  history: {
    title: 'Review project decisions',
    text: 'Expand any event to see the original brief, replies, edits, downloads and scope approvals.',
  },
  checklist: {
    title: 'Export your project checklist',
    text: 'Inspect the Markdown preview and download checklist.md with requirements, evidence, answers and materials.',
  },
}

export function TutorialTip({
  page, projectId, onUseExample,
}: {
  page: Page
  projectId?: string
  onUseExample?: (text: string) => void
}) {
  const tip = tips[page] ?? tips.requirements
  const key = projectId ? 'briefready:page-guide:' + projectId + ':' + page : undefined
  const [visible, setVisible] = useState(() => {
    try { return !key || sessionStorage.getItem(key) !== 'dismissed' }
    catch { return true }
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
    } catch { /* The guide also works without browser storage. */ }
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

  if (!visible) return (
    <button type="button" className="page-guide-reopen" onClick={() => changeVisibility(true)}>
      <BookOpen size={14} /> Show page guide
    </button>
  )
  return (
    <aside className="page-guide" aria-label="Page guide">
      <div className="page-guide-main">
        <span className="page-guide-icon"><BookOpen size={18} /></span>
        <div className="page-guide-content">
          <h3>{tip.title}</h3>
          <p>{tip.text}</p>
          {tip.example && (
            <div className="page-guide-actions">
              {onUseExample && (
                <button type="button" className="btn small guide-use" onClick={() => onUseExample(tip.example!.text)}>
                  {page === 'create' ? 'Use demo email' : 'Use demo reply'}
                </button>
              )}
              <button type="button" className="inline-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Hide example' : 'View example'} <ChevronDown size={14} className={expanded ? 'guide-chevron-up' : ''} />
              </button>
            </div>
          )}
        </div>
        <button type="button" className="icon-btn page-guide-close" aria-label="Dismiss page guide" onClick={() => changeVisibility(false)}>
          <X size={17} />
        </button>
      </div>
      {expanded && tip.example && (
        <div className="tutorial-example">
          <div className="between">
            <label htmlFor={id}>{tip.example.label}</label>
            <button type="button" className="btn small" onClick={copy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy text'}
            </button>
          </div>
          <textarea id={id} ref={field} readOnly rows={4} value={tip.example.text} spellCheck={false} />
          {manual && <p className="helper" role="status">Text selected. Use your device’s copy command.</p>}
        </div>
      )}
    </aside>
  )
}
