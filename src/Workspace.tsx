import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  ScanLine,
  Download,
  FileCheck2,
  FileText,
  History,
  Inbox,
  ListFilter,
  ListChecks,
  Mail,
  MessageSquareText,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react'
import { activityIcons, Badge, Modal, ProjectIcon } from './shared'
import {
  currentApproval,
  dateLabel,
  engineLabel,
  padded,
  pathFor,
  questions,
  versionOf,
  type Approval,
  type Material,
  type ProjectProps,
  type Requirement,
  type Section,
} from './model'
import { checklist } from './checklist'
import { Email, Replies } from './Correspondence'
import { isBakeryBrief, TutorialTip } from './Tutorial'
import { CodeReview, type CodeScan } from './CodeReview'

const tabs = [
  ['requirements', 'Requirements', ListChecks],
  ['email', 'Clarification email', Mail],
  ['replies', 'Replies', MessageSquareText],
  ['materials', 'Materials', Package],
  ['scope', 'Scope approval', FileCheck2],
  ['checklist', 'Checklist', FileText],
  ['verification', 'Code verification', ScanLine],
  ['history', 'History', History],
] as const
const classifications: Requirement['status'][] = ['Confirmed', 'Unclear', 'Missing']
const materialStates: Material['status'][] = ['Missing', 'Promised', 'Received', 'Reviewed']

function ProjectNav({ p, section }: Pick<ProjectProps, 'p'> & { section: Section }) {
  const nav = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const links = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  function updateEdges() {
    const el = track.current!
    setAtStart(el.scrollLeft <= 1)
    setAtEnd(el.scrollWidth - el.clientWidth - el.scrollLeft <= 1)
  }
  useLayoutEffect(() => {
    const measure = () => {
      setOverflow(links.current!.offsetWidth > nav.current!.clientWidth)
      updateEdges()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(nav.current!)
    observer.observe(links.current!)
    measure()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = track.current!
    const current = el.querySelector<HTMLAnchorElement>('[aria-current]')
    if (current) el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2
    updateEdges()
  }, [section, overflow])

  function move(direction: number) {
    const el = track.current!
    el.scrollBy({ left: direction * el.clientWidth * 0.75 })
  }
  return (
    <nav className="project-tabs" aria-label="Project" ref={nav}>
      {overflow && (
        <button aria-label="Scroll tabs left" onClick={() => move(-1)} disabled={atStart}>
          <ChevronLeft size={17} />
        </button>
      )}
      <div className="tab-track" ref={track} onScroll={updateEdges}>
        <div className="tab-links" ref={links}>
          {tabs.map(([id, label, Icon]) => (
            <a key={id} href={pathFor(p, id)} aria-current={section === id ? 'page' : undefined}>
              <Icon size={16} />
              {label}
            </a>
          ))}
        </div>
      </div>
      {overflow && (
        <button aria-label="Scroll tabs right" onClick={() => move(1)} disabled={atEnd}>
          <ChevronRight size={17} />
        </button>
      )}
    </nav>
  )
}

type Status = Requirement['status'] | Material['status']

function summarize(items: { status: Status }[], order: Status[]) {
  return order.map((status) => ({ status, count: items.filter((item) => item.status === status).length }))
}

function StatusFilter({
  counts,
  filter,
  choose,
}: {
  counts: ReturnType<typeof summarize>
  filter: string
  choose: (value: string) => void
}) {
  const options = [{ status: 'All', count: counts.reduce((n, item) => n + item.count, 0) }, ...counts]
  return (
    <div className="req-filters">
      {options.map(({ status, count }) => (
        <button key={status} type="button" aria-pressed={filter === status} onClick={() => choose(status)}>
          {status} <span>{count}</span>
        </button>
      ))}
      <label className="compact-filter">
        <ListFilter size={16} />
        <select aria-label="Filter by status" value={filter} onChange={(e) => choose(e.target.value)}>
          {options.map(({ status, count }) => (
            <option key={status} value={status}>
              {status} ({count})
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Breakdown({
  counts,
  goal,
}: {
  counts: ReturnType<typeof summarize>
  goal: 'Confirmed' | 'Reviewed'
}) {
  const total = counts.reduce((n, item) => n + item.count, 0)
  const done = counts.find((item) => item.status === goal)?.count ?? 0
  let cumulative = 0
  return (
    <>
      <p>
        {done} of {total} {goal.toLowerCase()}
      </p>
      <div className="status-breakdown">
        <div className="status-ring" aria-hidden="true">
          <svg viewBox="0 0 100 100" fill="none" strokeWidth={10}>
            <circle cx={50} cy={50} r={44} stroke="var(--line)" />
            {counts.map(({ status, count }) => {
              if (!count) return null
              const arc = (100 * count) / total
              const start = cumulative
              cumulative += arc
              return (
                <circle
                  key={status}
                  className={'key-' + status}
                  stroke="currentColor"
                  cx={50}
                  cy={50}
                  r={44}
                  pathLength={100}
                  strokeDasharray={arc + ' 100'}
                  strokeDashoffset={-start}
                />
              )
            })}
          </svg>
          {total ? Math.round((100 * done) / total) + '%' : '—'}
        </div>
        <dl>
          {counts.map(({ status, count }) => (
            <div key={status}>
              <dt>
                <i className={'key-' + status} />
                {status}
              </dt>
              <dd>{count}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  )
}

// A native modal hides the page's notifications. Only show errors from this dialog's own actions.
function useDialogAction({ commit, busy, failure }: ProjectProps) {
  const [failed, setFailed] = useState(false)
  const submit: ProjectProps['commit'] = async (command, message) => {
    if (busy) return false
    setFailed(false)
    const saved = await commit(command, message)
    setFailed(!saved)
    return saved
  }
  return {
    submit,
    error: failed ? failure || 'Couldn’t save these changes. Try again.' : '',
    clear: () => setFailed(false),
  }
}

function FormError({ message }: { message: string }) {
  const error = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (message) error.current?.focus()
  }, [message])
  return message ? (
    <p role="alert" className="error" ref={error} tabIndex={-1}>
      {message}
    </p>
  ) : null
}

export function Workspace(props: ProjectProps & { section: Section }) {
  const { p, section, download, busy } = props
  // Workspace is keyed by project ID. Source evidence never enters the persisted Project.
  const [scan, setScan] = useState<CodeScan | null>(null)
  const [brief, setBrief] = useState(false)
  const [excerpt, setExcerpt] = useState('')
  const [snapshot, setSnapshot] = useState<Approval>()
  const highlight = useRef<HTMLElement>(null)
  const approved = snapshot ?? currentApproval(p)
  const index = excerpt ? p.brief.indexOf(excerpt) : -1
  const showBrief = (evidence: string) => {
    setExcerpt(evidence)
    setBrief(true)
  }
  useLayoutEffect(() => {
    setBrief(false)
    setSnapshot(undefined)
  }, [section])
  useEffect(() => {
    if (brief) highlight.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [brief, index])
  return (
    <div className="project wrap" id="workspace">
      <div className="project-head between">
        <div className="project-identity">
          <ProjectIcon name={p.name} size={48} />
          <div>
            <h1>{p.name}</h1>
            <div className="client-line">
              {p.client && (
                <>
                  <span>{p.client}</span>
                  <i />
                </>
              )}
              <span>
                Scope v{approved?.version ?? versionOf(p)} {approved ? 'approved' : 'draft'}
              </span>
            </div>
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={() => showBrief('')}>
            <FileText size={16} />
            Original brief
          </button>
          <button className="btn primary" disabled={busy} onClick={() => download(snapshot)}>
            <Download size={16} />
            Download checklist
          </button>
        </div>
      </div>
      <ProjectNav p={p} section={section || 'requirements'} />
      <div key={section} className="section-body">
        {section !== 'replies' && <TutorialTip page={section || 'requirements'} projectId={p.id} bakery={isBakeryBrief(p.brief)} />}
        {section === 'email' ? (
          <Email {...props} />
        ) : section === 'replies' ? (
          <Replies {...props} />
        ) : section === 'materials' ? (
          <Materials {...props} />
        ) : section === 'scope' ? (
          <Scope {...props} selected={snapshot} setSelected={setSnapshot} />
        ) : section === 'verification' ? (
          <CodeReview project={p} scan={scan} onChange={setScan} />
        ) : section === 'history' ? (
          <Timeline {...props} />
        ) : section === 'checklist' ? (
          <Checklist {...props} />
        ) : (
          <Requirements {...props} showBrief={showBrief} />
        )}
      </div>
      {brief && (
        <Modal
          title="Original client brief"
          onClose={() => setBrief(false)}
          large
          subtitle={dateLabel(p.created)}
        >
          <div className="raw-brief">
            {index >= 0 ? (
              <>
                {p.brief.slice(0, index)}
                <mark ref={highlight}>{excerpt}</mark>
                {p.brief.slice(index + excerpt.length)}
              </>
            ) : (
              p.brief
            )}
          </div>
          <div className="form-actions">
            <button className="btn" onClick={() => setBrief(false)}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Requirements(props: ProjectProps & { showBrief: (e: string) => void }) {
  const { p, busy, showBrief } = props
  const action = useDialogAction(props)
  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState(p.requirements[0]?.id || '')
  const [editing, setEditing] = useState<Requirement>()
  const [remove, setRemove] = useState(false)
  const [error, setError] = useState('')
  const rows = p.requirements.filter((r) => filter === 'All' || r.status === filter)
  const counts = summarize(p.requirements, classifications)
  const pending = questions(p)
  const next = p.nextReq ?? p.requirements.length + 1
  const adding = editing && !p.requirements.some((r) => r.id === editing.id)
  const close = () => {
    setEditing(undefined)
    setError('')
    setRemove(false)
    action.clear()
  }
  function confirmRemoval(confirm: boolean) {
    setError('')
    action.clear()
    setRemove(confirm)
  }
  const selectFilter = (f: string) => {
    setFilter(f)
    setExpanded(p.requirements.find((r) => f === 'All' || r.status === f)?.id || '')
  }
  const approved = currentApproval(p)
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !editing) return
    const r = { ...editing, title: editing.title.trim(), question: editing.question.trim() }
    if (!r.title || (!r.question && r.status !== 'Confirmed')) {
      setError('Give the requirement a title and each open issue a question.')
      return
    }
    setError('')
    const saved = await action.submit(
      { type: 'saveRequirement', item: r },
      adding ? 'Requirement added' : 'Requirement saved',
    )
    if (!saved) return
    setFilter('All')
    setExpanded(r.id)
    close()
  }
  async function deleteItem() {
    if (busy || !editing) return
    const removed = await action.submit(
      { type: 'removeRequirement', id: editing.id },
      'Requirement removed',
    )
    if (!removed) return
    setFilter('All')
    close()
  }
  return (
    <div className="split">
      <section className="project-items">
        <div className="between section-title">
          <h2>Requirements</h2>
          <button
            className="btn small"
            disabled={busy}
            onClick={() =>
              setEditing({
                id: 'REQ-' + padded(next),
                title: '',
                status: 'Unclear',
                question: '',
                evidence: '',
              })
            }
          >
            <Plus size={16} />
            Add requirement
          </button>
        </div>
        <StatusFilter counts={counts} filter={filter} choose={selectFilter} />
        <div className="req-list">
          {rows.map((r) => (
            <article className={'req' + (expanded === r.id ? ' is-open' : '')} key={r.id}>
              <button
                className="req-summary"
                aria-expanded={expanded === r.id}
                onClick={() => setExpanded(expanded === r.id ? '' : r.id)}
              >
                <span className="rid">{r.id}</span>
                <span className="req-name">{r.title}</span>
                <Badge status={r.status} />
                <ChevronDown size={17} />
              </button>
              {expanded === r.id && (
                <div className="req-details">
                  {r.evidence ? (
                    <>
                      <div className="mini-label">Source evidence</div>
                      <blockquote>“{r.evidence}”</blockquote>
                    </>
                  ) : (
                    <p className="helper">
                      {r.status === 'Missing'
                        ? 'This detail is missing from the brief.'
                        : 'No source wording attached.'}
                    </p>
                  )}
                  {r.question && r.status !== 'Confirmed' && (
                    <div className="evidence-note">
                      <div className="mini-label">
                        <CircleHelp size={14} /> Open question
                      </div>
                      <p>{r.question}</p>
                    </div>
                  )}
                  {r.answer && (
                    <>
                      <div className="mini-label">
                        {r.status === 'Confirmed' ? 'Decision' : 'Partial answer'}
                      </div>
                      <p className="preserve">{r.answer}</p>
                    </>
                  )}
                  <div className="between req-actions">
                    <button className="inline-link" onClick={() => showBrief(r.evidence)}>
                      <FileText size={15} />
                      {r.evidence ? 'View in brief' : 'Read brief'}
                    </button>
                    <button className="btn small" disabled={busy} onClick={() => setEditing({ ...r })}>
                      <Pencil size={14} />
                      Edit
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
          {!rows.length && (
            <div className="empty">
              <Inbox size={25} />
              <h3>No {filter === 'All' ? '' : filter.toLowerCase()} requirements</h3>
              {filter !== 'All' && (
                <button className="inline-link" onClick={() => selectFilter('All')}>
                  Show all requirements
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      <aside className="panel summary">
        <h3>Scope readiness</h3>
        <Breakdown counts={counts} goal="Confirmed" />
        <hr />
        {pending.length ? (
          <>
            <h3>
              {pending.length} open question{pending.length > 1 ? 's' : ''}
            </h3>
            <p>Ask the client about unclear or missing details.</p>
            <a className="btn primary arrow" href={pathFor(p, 'email')}>
              Clarification email <ArrowRight size={17} />
            </a>
          </>
        ) : (
          <>
            <h3>
              {approved
                ? 'Scope approved'
                : p.requirements.length
                  ? 'All questions resolved'
                  : 'Add a requirement'}
            </h3>
            <p>
              {approved
                ? 'Changes will open the next draft and preserve the approved version.'
                : 'Review the scope and client materials before approval.'}
            </p>
            <a className="btn primary arrow" href={pathFor(p, 'scope')}>
              Review scope <ArrowRight size={17} />
            </a>
          </>
        )}
        <a className="btn" href={pathFor(p, 'checklist')}>
          <FileText size={16} />
          Preview checklist.md
        </a>
        <p className="local-note">
          <Sparkles size={14} />
          {!p.engine
            ? 'Requirements ready for review.'
            : p.engine === 'rules'
              ? 'Analyzed with fallback rules'
              : 'Analyzed with ' + engineLabel(p.engine)}
        </p>
      </aside>
      {editing && (
        <Modal
          title={remove ? 'Remove requirement?' : adding ? 'Add requirement' : 'Edit ' + editing.id}
          onClose={() => !busy && close()}
        >
          {remove ? (
            <>
              <p className="body-copy">
                This removes “{editing.title}” from the draft. Its history and any approved versions will
                remain.
              </p>
              <FormError message={action.error} />
              <div className="form-actions">
                <button className="btn" disabled={busy} onClick={() => confirmRemoval(false)}>
                  Cancel
                </button>
                <button className="btn danger" disabled={busy} onClick={deleteItem}>
                  {busy ? 'Removing…' : 'Remove requirement'}
                </button>
              </div>
            </>
          ) : (
            <form className="form-stack" aria-busy={busy} onSubmit={save}>
              <label>
                Requirement
                <input
                  disabled={busy}
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  required
                  maxLength={1000}
                />
              </label>
              <label>
                Classification
                <select
                  disabled={busy}
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as Requirement['status'] })
                  }
                >
                  {classifications.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {editing.status !== 'Confirmed' && (
                <label>
                  Clarification question
                  <textarea
                    disabled={busy}
                    required
                    maxLength={1000}
                    rows={3}
                    value={editing.question}
                    onChange={(e) => setEditing({ ...editing, question: e.target.value })}
                  />
                </label>
              )}
              <label>
                Decision notes <small>Optional</small>
                <textarea
                  disabled={busy}
                  rows={2}
                  maxLength={16000}
                  value={editing.answer || ''}
                  onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                  placeholder="Record any agreed details…"
                />
              </label>
              {editing.evidence && (
                <div>
                  <div className="mini-label">Original wording</div>
                  <blockquote>“{editing.evidence}”</blockquote>
                </div>
              )}
              <FormError message={error || action.error} />
              <div className="form-actions">
                {!adding && (
                  <button
                    className="icon-btn push-left"
                    aria-label="Remove requirement"
                    type="button"
                    disabled={busy}
                    onClick={() => confirmRemoval(true)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
                <button type="button" className="btn flat" disabled={busy} onClick={close}>
                  Cancel
                </button>
                <button className="btn primary" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : adding ? 'Add requirement' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}

function Materials(props: ProjectProps) {
  const { p, busy, commit } = props
  const action = useDialogAction(props)
  const [editing, setEditing] = useState<Material>()
  const [remove, setRemove] = useState(false)
  const [filter, setFilter] = useState('All')
  const next = p.nextMat ?? p.materials.length + 1
  const adding = editing && !p.materials.some((m) => m.id === editing.id)
  const rows = p.materials.filter((m) => filter === 'All' || m.status === filter)
  const counts = summarize(p.materials, materialStates)
  function close() {
    setEditing(undefined)
    setRemove(false)
    action.clear()
  }
  function confirmRemoval(confirm: boolean) {
    action.clear()
    setRemove(confirm)
  }
  async function save(item: Material) {
    if (busy) return
    const m = { ...item, name: item.name.trim(), note: item.note.trim() }
    if (!m.name) return
    const submit = editing ? action.submit : commit
    const saved = await submit(
      { type: 'saveMaterial', item: m },
      adding ? 'Material added' : 'Material updated',
    )
    if (!saved) return
    if (adding) setFilter('All')
    close()
  }
  async function deleteItem() {
    if (busy || !editing) return
    const removed = await action.submit({ type: 'removeMaterial', id: editing.id }, 'Material removed')
    if (removed) close()
  }
  return (
    <div className="split">
      <section className="project-items">
        <div className="between section-title">
          <h2>Materials</h2>
          <button
            className="btn small"
            disabled={busy}
            onClick={() => setEditing({ id: 'MAT-' + padded(next), name: '', status: 'Missing', note: '' })}
          >
            <Plus size={16} />
            Add material
          </button>
        </div>
        <StatusFilter counts={counts} filter={filter} choose={setFilter} />
        <div className="material-list">
          {rows.map((m) => (
            <article key={m.id} className="material-row">
              <div className="event-icon">
                <Package size={18} />
              </div>
              <div className="material-name">
                <h3>{m.name}</h3>
                <p>{m.note || m.id}</p>
              </div>
              <div className="state-select">
                <Badge status={m.status} />
                <ChevronDown size={15} />
                <select
                  aria-label={m.name + ' status'}
                  disabled={busy}
                  value={m.status}
                  onChange={(e) => save({ ...m, status: e.target.value as Material['status'] })}
                >
                  {materialStates.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <button
                className="icon-btn"
                aria-label={'Edit ' + m.name}
                disabled={busy}
                onClick={() => setEditing(m)}
              >
                <Pencil size={16} />
              </button>
            </article>
          ))}
          {!rows.length && (
            <div className="empty">
              <Package />
              <h3>No {filter === 'All' ? '' : filter.toLowerCase()} materials</h3>
              <p className="helper">
                {filter === 'All'
                  ? 'Track any files, copy or access the client needs to supply.'
                  : 'Select another status to view other materials.'}
              </p>
            </div>
          )}
        </div>
      </section>
      <aside className="panel summary">
        <h3>Material review</h3>
        <Breakdown counts={counts} goal="Reviewed" />
        <hr />
        <p>Scope approval records every material and its current status.</p>
        <a className="btn primary arrow" href={pathFor(p, 'scope')}>
          Review scope <ArrowRight size={17} />
        </a>
      </aside>
      {editing && (
        <Modal
          title={remove ? 'Remove material?' : adding ? 'Add material' : 'Edit material'}
          onClose={() => !busy && close()}
        >
          {remove ? (
            <>
              <p className="body-copy">Remove “{editing.name}” from this draft?</p>
              <FormError message={action.error} />
              <div className="form-actions">
                <button className="btn flat" disabled={busy} onClick={() => confirmRemoval(false)}>
                  Cancel
                </button>
                <button className="btn danger" disabled={busy} onClick={deleteItem}>
                  {busy ? 'Removing…' : 'Remove material'}
                </button>
              </div>
            </>
          ) : (
            <form
              className="form-stack"
              aria-busy={busy}
              onSubmit={(e) => {
                e.preventDefault()
                save(editing)
              }}
            >
              <label>
                Material name
                <input
                  required
                  disabled={busy}
                  value={editing.name}
                  maxLength={300}
                  placeholder="e.g. Product photography"
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label>
                Status
                <select
                  disabled={busy}
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as Material['status'] })}
                >
                  {materialStates.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Notes <small>Optional</small>
                <textarea
                  rows={3}
                  disabled={busy}
                  maxLength={2000}
                  value={editing.note}
                  onChange={(e) => setEditing({ ...editing, note: e.target.value })}
                  placeholder="What’s needed and by when?"
                />
              </label>
              <FormError message={action.error} />
              <div className="form-actions">
                {!adding && (
                  <button
                    type="button"
                    className="icon-btn push-left"
                    aria-label="Remove material"
                    disabled={busy}
                    onClick={() => confirmRemoval(true)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
                <button className="btn flat" type="button" disabled={busy} onClick={close}>
                  Cancel
                </button>
                <button className="btn primary" disabled={busy || !editing.name.trim()}>
                  {busy ? 'Saving…' : adding ? 'Add material' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}

function Scope(props: ProjectProps & { selected?: Approval; setSelected: (value?: Approval) => void }) {
  const { p, busy, download, selected, setSelected } = props
  const action = useDialogAction(props)
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState('')
  const approved = selected || currentApproval(p)
  const { requirements, materials } = approved ?? p
  const version = approved?.version ?? versionOf(p)
  const open = requirements.filter((r) => r.status !== 'Confirmed')
  const unreviewed = materials.filter((m) => m.status !== 'Reviewed')
  async function approve() {
    if (busy || approved || open.length || !requirements.length) return
    const saved = await action.submit(
      { type: 'approve', version, note: note.trim() },
      'Scope v' + version + ' approved',
    )
    if (!saved) return
    setNote('')
    setConfirm(false)
  }
  return (
    <div className="split">
      <section className="panel scope">
        <div className="between">
          <h2>Scope v{version}</h2>
          {approved ? <Badge status="Approved" /> : <span className="draft-tag">Draft</span>}
        </div>
        <p>{approved ? 'Approved on ' + dateLabel(approved.at) : 'Review this version before approval.'}</p>
        {selected && (
          <button className="inline-link return-to-draft" onClick={() => setSelected(undefined)}>
            <Undo2 size={15} /> Back to current scope
          </button>
        )}
        {approved?.note && <blockquote>{approved.note}</blockquote>}
        <h3>
          Requirements <span>{requirements.length}</span>
        </h3>
        {requirements.map((r) => (
          <div className="scope-row" key={r.id}>
            <div>
              <span className="rid">{r.id}</span> {r.title}
              {(r.answer || r.status !== 'Confirmed') && (
                <p>{r.status === 'Confirmed' ? r.answer : r.question}</p>
              )}
            </div>
            <Badge status={r.status} />
          </div>
        ))}
        {!requirements.length && <p>Add at least one requirement to approve this scope.</p>}
        <h3>
          Materials <span>{materials.length}</span>
        </h3>
        {materials.map((m) => (
          <div className="scope-row" key={m.id}>
            <div>
              {m.name}
              {m.note && <p>{m.note}</p>}
            </div>
            <Badge status={m.status} />
          </div>
        ))}
        {!materials.length && <p>No client materials recorded.</p>}
      </section>
      <aside className="summary panel">
        {approved ? (
          <>
            <div className="symbol">
              <CircleCheck />
            </div>
            <h3>Approved version</h3>
            <p>Future edits will keep this version intact.</p>
            <button className="btn primary" disabled={busy} onClick={() => download(approved)}>
              <Download size={16} />
              Download v{version}
            </button>
          </>
        ) : (
          <>
            <h3>Approval review</h3>
            <div className={'review-note' + (!open.length && requirements.length ? ' ready' : '')}>
              {open.length ? (
                <>
                  {open.length} open question{open.length !== 1 ? 's' : ''}. Confirm each requirement to
                  approve this scope.
                </>
              ) : !requirements.length ? (
                'No requirements yet.'
              ) : (
                'All requirements confirmed.'
              )}
            </div>
            <p>
              {unreviewed.length
                ? unreviewed.length +
                  ' material' +
                  (unreviewed.length > 1 ? 's are' : ' is') +
                  ' still pending review. You can approve the scope with these items pending.'
                : 'No materials pending review.'}
            </p>
            {open.length || !requirements.length ? (
              <a className="btn primary arrow" href={pathFor(p)}>
                Review requirements <ArrowRight size={17} />
              </a>
            ) : (
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  action.clear()
                  setConfirm(true)
                }}
              >
                <Check size={17} />
                Approve scope v{version}
              </button>
            )}
            <a className="btn" href={pathFor(p, 'materials')}>
              View materials
            </a>
          </>
        )}
        {p.approvals.length > 0 && (
          <>
            <hr />
            <h3>Version history</h3>
            {p.approvals.map((s) => (
              <button
                className="snapshot between"
                key={s.version}
                aria-pressed={s.version === approved?.version}
                onClick={() => {
                  setSelected(s.version === currentApproval(p)?.version ? undefined : s)
                  window.scrollTo({ top: 0 })
                }}
              >
                <span>
                  Approved v{s.version}
                  <small>{dateLabel(s.at)}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </>
        )}
      </aside>
      {confirm && (
        <Modal title={'Approve scope v' + version + '?'} onClose={() => !busy && setConfirm(false)}>
          <p className="body-copy">
            You’re recording approval for {requirements.length} confirmed requirement
            {requirements.length !== 1 ? 's' : ''} and the current materials list. This version will remain
            available in history.
          </p>
          {unreviewed.length > 0 && (
            <p className="warning">
              {unreviewed.length} material{unreviewed.length > 1 ? 's are' : ' is'} still pending review.
            </p>
          )}
          <form
            className="form-stack"
            aria-busy={busy}
            onSubmit={(e) => {
              e.preventDefault()
              approve()
            }}
          >
            <label>
              Approval note <small>Optional</small>
              <textarea
                rows={3}
                disabled={busy}
                maxLength={4000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Who approved the scope? Include any conditions…"
              />
            </label>
            <FormError message={action.error} />
            <div className="form-actions">
              <button type="button" className="btn flat" disabled={busy} onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button className="btn primary" type="submit" disabled={busy}>
                <Check size={16} />
                {busy ? 'Approving…' : 'Confirm approval'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function Timeline({ p }: ProjectProps) {
  const [all, setAll] = useState('All activity')
  const rows = p.history.filter(
    (h) =>
      all === 'All activity' ||
      (all === 'Replies' && h.type === 'reply') ||
      (all === 'Documents' && ['download', 'brief', 'email'].includes(h.type)) ||
      (all === 'Decisions' && ['approval', 'material', 'edit'].includes(h.type)),
  )
  return (
    <div className="split">
      <section className="project-items">
        <div className="between section-title">
          <h2>Project history</h2>
          <select
            className="history-filter"
            aria-label="Filter history"
            value={all}
            onChange={(e) => setAll(e.target.value)}
          >
            {['All activity', 'Replies', 'Documents', 'Decisions'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="history-list">
          {rows.map((h, i) => {
            const Icon = activityIcons[h.type]
            return (
              <details key={h.at + '-' + i}>
                <summary>
                  <span className={'event-icon event-' + h.type}>
                    <Icon size={17} />
                  </span>
                  <span>
                    {h.title}
                    <small>{dateLabel(h.at)}</small>
                  </span>
                  <ChevronDown size={17} />
                </summary>
                <div className="history-text preserve">{h.body}</div>
              </details>
            )
          })}
          {!rows.length && (
            <div className="empty">
              <History size={27} />
              <h3>No entries yet</h3>
            </div>
          )}
        </div>
      </section>
      <aside className="panel summary">
        <h3>Project documents</h3>
        <a className="btn" href={pathFor(p, 'email')}>
          <Mail size={16} />
          Clarification email
        </a>
        <a className="btn" href={pathFor(p, 'checklist')}>
          <FileText size={16} />
          Current checklist.md
        </a>
        <a className="btn" href={pathFor(p, 'scope')}>
          <FileCheck2 size={16} />
          Scope versions
        </a>
      </aside>
    </div>
  )
}
function Checklist({ p, download, busy }: ProjectProps) {
  return (
    <section className="panel check-preview">
      <div className="between">
        <div>
          <h2>checklist.md</h2>
          <p>
            Markdown preview for scope v{versionOf(p)} · {currentApproval(p) ? 'Approved' : 'Draft'}
          </p>
        </div>
        <a className="inline-link" href={pathFor(p)}>
          Requirements <ArrowRight size={16} />
        </a>
      </div>
      <pre>{checklist(p)}</pre>
      <button className="btn primary" disabled={busy} onClick={() => download()}>
        <Download size={16} /> Download checklist.md
      </button>
    </section>
  )
}
