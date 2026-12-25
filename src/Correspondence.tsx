import { isBakeryBrief, TutorialTip } from './Tutorial'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  History,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { currentApproval, engineLabel, pathFor, questions, type Project, type ProjectProps } from './model'
import { Badge, Modal } from './shared'
import './correspondence.css'

function QuestionList({ p, email = false }: { p: Project; email?: boolean }) {
  const open = questions(p)
  return (
    <aside className="panel question-panel">
      <div className="between">
        <h3>Open questions</h3>
        <span className="open-count">{open.length}</span>
      </div>
      {open.length ? (
        <ol className="cor-questions">
          {open.map((r, i) => (
            <li key={r.id}>
              <div className="between">
                <span className="rid">{r.id}</span>
                <Badge status={r.status} />
              </div>
              <p>
                <span>{i + 1}.</span>
                {r.question || r.title}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="cor-clear">
          {p.requirements.length
            ? 'All requirements are confirmed.'
            : 'Add requirements to start collecting decisions.'}
        </p>
      )}
      <div className="cor-next">
        {email && (
          <a href={pathFor(p, 'replies')} className="inline-link">
            Import a reply <ArrowRight size={15} />
          </a>
        )}
        {!email && open.length > 0 && (
          <a href={pathFor(p, 'email')} className="inline-link">
            View clarification email <ArrowRight size={15} />
          </a>
        )}
        {!open.length && (
          <a
            href={pathFor(p, email && p.requirements.length ? 'scope' : 'requirements')}
            className="inline-link"
          >
            {email && p.requirements.length ? 'Review scope' : 'View requirements'} <ArrowRight size={15} />
          </a>
        )}
      </div>
    </aside>
  )
}

type Draft = NonNullable<Project['draft']>

// Keep the last keystrokes across a fast reload while IndexedDB finishes writing.
function recoverDraft(key: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      typeof saved?.body === 'string' &&
      typeof saved.subject === 'string' &&
      typeof saved.source === 'string'
    )
      return { subject: saved.subject, body: saved.body, source: saved.source }
  } catch {
    // A restricted browser can still use normal API saves.
  }
  return null
}

function cacheDraft(key: string, draft: Draft, remove = false) {
  try {
    const value = JSON.stringify(draft)
    if (!remove) sessionStorage.setItem(key, value)
    else if (sessionStorage.getItem(key) === value) sessionStorage.removeItem(key)
  } catch {
    // IndexedDB is the durable store.
  }
}

function useEmailDraft(p: Project, commit: ProjectProps['commit']) {
  const key = `briefready:pending-email:${p.id}`
  const saved = p.draft ?? p.generated!
  const [working, setWorking] = useState(() => recoverDraft(key))
  const [failed, setFailed] = useState(Boolean(working))
  const latest = useRef(working)
  const timer = useRef<number | undefined>(undefined)

  const clear = useCallback(() => {
    if (latest.current) cacheDraft(key, latest.current, true)
    latest.current = null
    setWorking(null)
  }, [key])

  // A navigation can finish before the previous editor's save request returns.
  useEffect(() => {
    if (
      failed &&
      working &&
      working.body === saved.body &&
      working.subject === saved.subject &&
      working.source === saved.source
    )
      clear()
  }, [clear, failed, working, saved])

  const save = useCallback(
    async (value: Draft, type: 'draft' | 'archiveEmail' = 'draft', toast?: string) => {
      window.clearTimeout(timer.current)
      timer.current = undefined
      const sent = latest.current
      setFailed(false)
      const ok = await commit({ type, ...value }, toast)
      // Keep any newer keystrokes while an older version is saving.
      if (latest.current === sent && sent) {
        if (ok) clear()
        else setFailed(true)
      }
      return ok
    },
    [clear, commit],
  )

  useEffect(() => {
    const flush = () => {
      if (timer.current !== undefined && latest.current) void save(latest.current)
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [save])

  const draft = working ?? saved
  function edit(field: 'subject' | 'body', value: string) {
    const next = { subject: draft.subject, body: draft.body, source: draft.source, [field]: value }
    setWorking(next)
    latest.current = next
    cacheDraft(key, next)
    setFailed(false)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void save(next), 350)
  }

  return { draft, edit, save, dirty: !!working, failed }
}

export function Email({ p, commit, notify, busy }: ProjectProps) {
  const open = questions(p)
  const generated = p.generated!
  const { draft, edit, save, dirty, failed } = useEmailDraft(p, commit)
  const [regenerating, setRegenerating] = useState(false)
  const stale = draft.source !== generated.source
  const ready = !!(draft.subject.trim() && draft.body.trim())
  const [manualCopy, setManualCopy] = useState(false)
  const copyField = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (manualCopy) {
      copyField.current?.focus()
      copyField.current?.select()
    }
  }, [manualCopy])
  const fullEmail = `Subject: ${draft.subject}\n\n${draft.body}`
  async function regenerate() {
    setRegenerating(true)
    try {
      if (dirty && !(await save(draft))) return
      await commit(
        { type: 'regenerate' },
        draft.body.trim() || draft.subject.trim()
          ? 'Draft regenerated. Previous version saved to history.'
          : 'Draft regenerated',
      )
    } finally {
      setRegenerating(false)
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(fullEmail)
      notify('Email copied')
    } catch {
      setManualCopy(true)
    }
  }
  if (!p.requirements.length && !p.draft && !dirty)
    return (
      <div className="split cor-flow">
        <section className="panel">
          <h2>Clarification email</h2>
          <p className="cor-intro">Add requirements to draft questions for your client.</p>
          <a className="btn primary" href={pathFor(p)}>
            Add requirements <ArrowRight size={16} />
          </a>
        </section>
        <QuestionList p={p} email />
      </div>
    )
  return (
    <div className="split cor-flow">
      <section className="panel email-editor">
        <div className="between cor-heading">
          <h2>{open.length || stale ? 'Clarification email' : 'Scope confirmation'}</h2>
          {(p.draft || dirty) && (
            <button className="inline-link" onClick={regenerate} disabled={busy || regenerating}>
              <RefreshCw size={15} />
              Regenerate
            </button>
          )}
        </div>
        {stale ? (
          <div className="cor-alert" role="status">
            <p>
              The questions have changed. Regenerate to update this draft and save the previous version in
              history.
            </p>
            <button
              className="inline-link"
              disabled={busy || regenerating}
              onClick={() => save({ ...draft, source: generated.source }, 'draft', 'Current draft kept')}
            >
              Keep my draft
            </button>
          </div>
        ) : (
          <p className="cor-intro">Your edits save automatically in this browser.</p>
        )}
        <div className="form-stack">
          <label>
            Subject
            <input
              maxLength={300}
              disabled={regenerating}
              value={draft.subject}
              onChange={(e) => edit('subject', e.target.value)}
            />
          </label>
          <label>
            Message
            <textarea
              rows={11}
              maxLength={60000}
              disabled={regenerating}
              value={draft.body}
              onChange={(e) => edit('body', e.target.value)}
            />
          </label>
        </div>
        <div className="form-actions">
          <span className="helper cor-saved" role="status">
            {dirty ? (
              failed ? (
                <button className="inline-link" disabled={busy} onClick={() => save(draft)}>
                  Draft unsaved · Retry
                </button>
              ) : (
                'Saving draft…'
              )
            ) : p.draft ? (
              <>
                <Check size={15} /> Draft saved
              </>
            ) : null}
          </span>
          <button
            className="btn"
            disabled={!ready || busy || regenerating}
            onClick={() => save(draft, 'archiveEmail', 'Email saved to history')}
          >
            <History size={16} />
            Save to history
          </button>
          <button className="btn primary" disabled={!ready || regenerating} onClick={copy}>
            <Copy size={16} />
            Copy email
          </button>
        </div>
      </section>
      <QuestionList p={p} email />
      {manualCopy && (
        <Modal
          title="Copy email"
          subtitle="Select and copy the draft to paste it into your email app."
          onClose={() => setManualCopy(false)}
        >
          <textarea
            aria-label="Email to copy"
            ref={copyField}
            readOnly
            rows={12}
            value={fullEmail}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="form-actions">
            <button className="btn primary" onClick={() => setManualCopy(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

type Match = { text: string; keepOpen: boolean }

export function Replies({ p, commit, busy, matchReply }: ProjectProps) {
  const open = questions(p)
  const [matching, setMatching] = useState(false)
  const currentRequest = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => currentRequest.current?.abort(), [])
  const [engine, setEngine] = useState('')
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [phase, setPhase] = useState<'paste' | 'review' | 'saved'>('paste')
  const [matches, setMatches] = useState<Record<string, Match>>({})
  const [result, setResult] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const answered = open.filter((r) => matches[r.id]?.text.trim())
  const confirming = answered.filter((r) => !matches[r.id].keepOpen)
  function show(next: typeof phase) {
    setPhase(next)
    requestAnimationFrame(() => heading.current?.focus())
  }
  async function review() {
    if (busy || matching || !reply.trim()) return
    if (!open.length) return apply()
    if (Object.keys(matches).length) return show('review')
    const job = new AbortController()
    currentRequest.current = job
    setMatching(true)
    setError('')
    try {
      const result = await matchReply(reply, job.signal)
      if (job.signal.aborted) return
      setMatches(
        Object.fromEntries(open.map((r) => [r.id, { text: result.answers[r.id] || '', keepOpen: false }])),
      )
      setEngine(result.engine)
      show('review')
    } catch (error) {
      if (!job.signal.aborted)
        setError(error instanceof Error ? error.message : 'Couldn’t match this reply. Please try again.')
    } finally {
      currentRequest.current = undefined
      setMatching(false)
    }
  }
  function update(id: string, patch: Partial<Match>) {
    setMatches((old) => ({ ...old, [id]: { ...(old[id] ?? { text: '', keepOpen: false }), ...patch } }))
  }
  async function apply() {
    if (!reply.trim() || busy || matching) return
    const reviewed = Object.fromEntries(answered.map((r) => [r.id, matches[r.id]]))
    if (!(await commit({ type: 'reply', text: reply, matches: reviewed }))) return
    setResult(
      confirming.length
        ? `${confirming.length} requirement${confirming.length === 1 ? '' : 's'} confirmed. The original reply and your decisions are in history.`
        : answered.length
          ? 'Your answers are in history. The questions are still open.'
          : 'The original reply is in history. No requirements changed.',
    )
    setReply('')
    setMatches({})
    show('saved')
  }
  if (phase === 'saved')
    return (
      <div className="split cor-flow">
        <section className="panel">
          <h2 ref={heading} tabIndex={-1} className="cor-success">
            <CheckCircle2 size={23} /> Reply saved
          </h2>
          <p className="cor-intro">{result}</p>
          <div className="cor-links">
            <a className="btn primary arrow" href={pathFor(p, 'materials')}>
              Track materials <ArrowRight size={16} />
            </a>
            <a className="btn" href={pathFor(p, 'scope')}>
              Review scope
            </a>
          </div>
          <div className="between cor-next">
            <button className="inline-link" onClick={() => show('paste')}>
              <RotateCcw size={15} />
              Add another reply
            </button>
            <a className="inline-link" href={pathFor(p, 'history')}>
              View history <ArrowRight size={15} />
            </a>
          </div>
        </section>
        <QuestionList p={p} />
      </div>
    )
  if (phase === 'review')
    return (
      <div className="split cor-flow">
        <section className="panel">
          <h2 ref={heading} tabIndex={-1}>
            Review answers
          </h2>
          <p className="helper cor-engine">
            {engine === 'numbered'
              ? 'Matched by question number'
              : engine === 'rules'
                ? 'Matched with fallback rules'
                : `Suggestions from ${engineLabel(engine)}`}
          </p>
          <p className="cor-intro">
            Edit each suggestion before applying it. Leave an answer blank to skip it, or keep a partial
            answer open.
          </p>
          {open.map((r, i) => (
            <div key={r.id} className="cor-match">
              <div className="between">
                <span className="rid">{r.id}</span>
                <Badge status={r.status} />
              </div>
              <label>
                {i + 1}. {r.question || r.title}
                <textarea
                  disabled={busy}
                  maxLength={16000}
                  value={matches[r.id]?.text ?? ''}
                  rows={2}
                  placeholder="No match. Enter an answer or leave blank."
                  onChange={(e) => update(r.id, { text: e.target.value })}
                />
              </label>
              {matches[r.id]?.text.trim() && (
                <label className="cor-partial">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={matches[r.id].keepOpen}
                    onChange={(e) => update(r.id, { keepOpen: e.target.checked })}
                  />
                  Keep this question open
                </label>
              )}
            </div>
          ))}
          <div className="cor-summary" aria-live="polite">
            {answered.length
              ? `${confirming.length} to confirm · ${open.length - confirming.length} left open`
              : 'Only the original reply will be saved.'}
          </div>
          <div className="form-actions">
            <button className="btn" disabled={busy} onClick={() => show('paste')}>
              <ArrowLeft size={16} />
              Edit reply
            </button>
            <button className="btn primary" disabled={busy} onClick={apply}>
              <Check size={16} />
              {busy ? 'Saving…' : answered.length ? 'Apply answers' : 'Save reply'}
            </button>
          </div>
        </section>
        <aside className="panel cor-source">
          <h3>Original reply</h3>
          <blockquote>{reply}</blockquote>
        </aside>
      </div>
    )
  return (
    <>
      {(open.length > 0 || isBakeryBrief(p.brief)) && (
        <TutorialTip
          page="replies"
          bakery={isBakeryBrief(p.brief)}
          projectId={p.id}
          disabled={matching || busy}
          onUseExample={(text) => {
            setReply(text)
            setMatches({})
            setError('')
          }}
        />
      )}
      <div className="split cor-flow">
        <section className="panel">
          <h2 ref={heading} tabIndex={-1}>
            Client reply
          </h2>
          <p className="cor-intro">
            {open.length
              ? 'BriefReady keeps the original response with the answers you approve.'
              : 'There are no open questions. You can still save a reply to project history.'}
          </p>
          <label htmlFor="client-reply">Reply text</label>
          <textarea
            id="client-reply"
            disabled={matching || busy}
            placeholder="Paste your client’s reply here…"
            rows={10}
            maxLength={16000}
            value={reply}
            onChange={(e) => {
              setReply(e.target.value)
              setMatches({})
              setError('')
            }}
          />
          {currentApproval(p) && (
            <p className="helper">Saving a reply keeps your approved scope unchanged.</p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            {matching && (
              <button className="btn flat" onClick={() => currentRequest.current?.abort()}>
                Stop matching
              </button>
            )}
            <button className="btn primary" disabled={!reply.trim() || busy || matching} onClick={review}>
              {matching ? (
                <>
                  <LoaderCircle size={16} className="loading" />
                  Matching answers…
                </>
              ) : open.length ? (
                <>
                  <Sparkles size={16} />
                  Match answers
                </>
              ) : (
                <>
                  <History size={16} />
                  Save reply
                </>
              )}
            </button>
          </div>
        </section>
        <QuestionList p={p} />
      </div>
    </>
  )
}
