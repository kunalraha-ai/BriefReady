import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import './base.css'
import Landing from './Landing'
import { distance, pathFor, type Project, type ProjectSummary, type Section } from './model'
import { activityIcons, Badge, Brand, Modal } from './shared'
import { createProject, messageOf, useWorkspace } from './api'
import { Engraving } from './Engraving'
import { Workspace } from './Workspace'
import { TutorialTip } from './Tutorial'
import './workspace.css'

function NewProject({ add, close }: { add: (p: Project) => void; close: () => void }) {
  const [name, setName] = useState('')
  const [client, setClient] = useState('')
  const [brief, setBrief] = useState('')
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const active = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => active.current?.abort(), [])
  function cancel() {
    if (!active.current) return close()
    active.current.abort()
    active.current = undefined
    setRunning(false)
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (active.current) return
    if (!name.trim() || !brief.trim()) {
      setError('Enter a project name and the original request.')
      return
    }
    const job = new AbortController()
    active.current = job
    setRunning(true)
    setError('')
    try {
      const { project } = await createProject({ name, client, brief }, job.signal)
      if (!job.signal.aborted) add(project)
    } catch (error) {
      if (!job.signal.aborted) setError(messageOf(error))
    } finally {
      if (active.current === job) {
        active.current = undefined
        setRunning(false)
      }
    }
  }
  return (
    <Modal
      title="New project"
      onClose={cancel}
      subtitle="Start with the client’s original wording. You can edit each requirement after analysis."
    >
      {!running && (
        <TutorialTip page="create" onUseExample={(text) => {
          setName((old) => old || 'Bakery website')
          setClient((old) => old || 'Alex')
          setBrief(text)
          setError('')
        }} />
      )}
      <form onSubmit={submit} className="form-stack">
        <label>
          Project name
          <input
            name="project"
            disabled={running}
            autoComplete="off"
            placeholder="e.g. Studio portfolio redesign"
            maxLength={90}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <label>
          Client name <small>Optional</small>
          <input
            name="client"
            disabled={running}
            autoComplete="off"
            placeholder="Person or company"
            value={client}
            maxLength={80}
            onChange={(e) => setClient(e.target.value)}
          />
        </label>
        <div>
          <label htmlFor="brief">Client brief</label>
          <textarea
            required
            id="brief"
            name="brief"
            disabled={running}
            value={brief}
            maxLength={16000}
            rows={6}
            placeholder="Paste the request, email or meeting notes here…"
            onChange={(e) => setBrief(e.target.value)}
          />
        </div>
        <p className="helper" role="status">
          {running
            ? 'Checking the brief for requirements, open questions and materials. Analysis may take a minute.'
            : 'BriefReady suggests requirements from your text. It uses rules when hosted AI is unavailable.'}
        </p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="btn flat" type="button" onClick={cancel}>
            {running ? 'Stop analysis' : 'Cancel'}
          </button>
          <button className="btn primary" type="submit" disabled={running}>
            {running ? <LoaderCircle className="loading" size={16} /> : <Sparkles size={16} />}
            {running ? 'Analyzing…' : 'Analyze brief'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Dashboard({ projects, add }: { projects: ProjectSummary[]; add: (p: Project) => void }) {
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState('All projects')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)
  const sorted = [...projects].sort((a, b) => b.updated - a.updated)
  const filtered = sorted.filter(
    (p) =>
      (filter === 'All projects' || p.status === filter) &&
      (p.name + ' ' + p.client).toLowerCase().includes(search.trim().toLowerCase()),
  )
  const timeline = projects.flatMap((p) => p.history.map((h) => ({ p, h }))).sort((a, b) => b.h.at - a.h.at)
  return (
    <div className="dash wrap" id="workspace">
      <div className="page-head between">
        <div>
          <h1>Projects</h1>
          <p>Review client briefs and track scope approvals.</p>
        </div>
        <button className="btn primary" onClick={() => setCreating(true)}>
          <Plus size={18} /> New project
        </button>
      </div>
      {projects.length > 0 && (
        <>
          <div className="between tools">
            <div className="filters">
              {['All projects', 'In review', 'Ready for approval', 'Approved'].map((f) => {
                const count = projects.filter((p) => f === 'All projects' || p.status === f).length
                if (!count && f === 'Ready for approval' && filter !== f) return null
                return (
                  <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>
                    {f} <span>{count}</span>
                  </button>
                )
              })}
            </div>
            <div className="input-wrap">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search projects"
                placeholder="Search projects"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="project-grid">
            {filtered.map((p) => (
              <a key={p.id} href={pathFor(p)} className="project-card">
                <figure>
                  <Engraving icon={p.icon} />
                </figure>
                <div className="card-body">
                  <div className="between">
                    <Badge status={p.status} />
                    <span className="ago">{distance(p.updated)}</span>
                  </div>
                  <h2>{p.name}</h2>
                  <div className="card-client">{p.client || 'No client name'}</div>
                  <div className="card-progress">
                    <div className="between">
                      <span>Requirements confirmed</span>
                      <strong>
                        {p.total - p.open} / {p.total}
                      </strong>
                    </div>
                    <div className="track">
                      <div style={{ width: ((p.total - p.open) / (p.total || 1)) * 100 + '%' }} />
                    </div>
                  </div>
                  <div className="between card-bottom">
                    <span>
                      {p.open
                        ? p.open + ' open question' + (p.open === 1 ? '' : 's')
                        : p.status === 'Approved'
                          ? 'Scope v' + p.version + ' approved'
                          : 'No open questions'}
                    </span>
                    <ArrowUpRight size={18} />
                  </div>
                </div>
              </a>
            ))}
          </div>
          {!filtered.length && (
            <div className="empty">
              <FolderOpen size={29} />
              <h3>No matching projects</h3>
              <button
                className="inline-link"
                onClick={() => {
                  setFilter('All projects')
                  setSearch('')
                }}
              >
                Clear search and filters
              </button>
            </div>
          )}
          <section className="recent">
            <div className="between">
              <h2>Recent activity</h2>
              {timeline.length > 4 && (
                <button className="inline-link" onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show less' : 'View all'}{' '}
                  <ChevronDown size={15} style={{ transform: expanded ? 'rotate(180deg)' : '' }} />
                </button>
              )}
            </div>
            {timeline.slice(0, expanded ? undefined : 4).map(({ p, h }, i) => {
              const Icon = activityIcons[h.type]
              return (
                <a key={i} className="activity-row" href={pathFor(p, 'history')}>
                  <span className="event-icon">
                    <Icon size={17} />
                  </span>
                  <span className="event-name">{h.title}</span>
                  <span className="event-project">{p.name}</span>
                  <span className="ago">{distance(h.at)}</span>
                  <ChevronRight size={15} />
                </a>
              )
            })}
          </section>
        </>
      )}
      {!projects.length && (
        <div className="empty first-project">
          <FolderOpen size={32} />
          <h2>No projects yet</h2>
          <p>Paste your first client brief to extract requirements and start reviewing the scope.</p>
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Plus size={17} /> Create your first project
          </button>
        </div>
      )}
      {creating && (
        <NewProject
          add={(p) => {
            setCreating(false)
            add(p)
          }}
          close={() => setCreating(false)}
        />
      )}
    </div>
  )
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const [toast, setToast] = useState('')
  const [about, setAbout] = useState(false)
  const time = useRef<number | undefined>(undefined)
  const [, area, id, section] = route.split('/')
  const home = !['project', 'dashboard'].includes(area)
  const notify = useCallback((msg: string) => {
    clearTimeout(time.current)
    setToast(msg)
    time.current = window.setTimeout(() => setToast(''), 3000)
  }, [])
  const { project, projects, loadError, retry, controls } = useWorkspace(
    home,
    area === 'project' ? id : undefined,
    notify,
  )
  useEffect(() => {
    const onChange = () => {
      setRoute(location.hash)
      setAbout(false)
      setToast('')
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  useLayoutEffect(() => {
    document.title = home
      ? 'BriefReady — From brief to clear scope'
      : (project ? project.name : 'Dashboard') + ' · BriefReady'
    const anchor = document.getElementById(route.slice(1))
    if (home && anchor) anchor.scrollIntoView()
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [route, home, project?.name])
  if (home) return <Landing />
  return (
    <div className="app">
      <a
        href="#workspace"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('appcontent')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="app-header">
        <div className="wrap between">
          <div className="crumbs">
            <Brand />
            <span className="slash">/</span>
            <a className="crumb-dash" href="#/dashboard">
              <LayoutDashboard size={16} />
              Dashboard
            </a>
            {project && (
              <>
                <ChevronRight size={14} />
                <span className="crumb-project">{project.name}</span>
              </>
            )}
          </div>
          <div className="header-actions">
            {project ? (
              <a className="btn small head-download" aria-label="Open checklist.md" href={pathFor(project, 'checklist')}>
                <FileText size={16} /> <span>checklist.md</span>
                <ArrowUpRight size={15} />
              </a>
            ) : (
              <button className="local" onClick={() => setAbout(true)}>
                <Database size={15} />
                Browser storage
              </button>
            )}
          </div>
        </div>
      </header>
      {controls.failure && (
        <div className="warning server-error wrap between" role="alert">
          <span>{controls.failure}</span>
          <button className="inline-link" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      )}
      <main tabIndex={-1} id="appcontent">
        {loadError ? (
          <section className="wrap server-state" role="alert">
            <p>{loadError}</p>
            <button className="btn" onClick={retry}>
              Try again
            </button>
          </section>
        ) : project ? (
          <Workspace key={project.id} p={project} section={section as Section} {...controls} />
        ) : projects ? (
          <Dashboard
            projects={projects}
            add={(p) => {
              location.hash = pathFor(p)
            }}
          />
        ) : (
          <div className="wrap server-state" role="status">
            <LoaderCircle size={20} className="loading" />
            Opening workspace…
          </div>
        )}
      </main>
      {about && (
        <Modal title="Your workspace" onClose={() => setAbout(false)}>
          <p className="body-copy">
            Projects, replies, drafts and approvals are saved in this browser using IndexedDB. They stay here after refreshes and are specific to this device, browser profile and site address.
          </p>
          <p className="body-copy">
            BriefReady uses a configured AI model or a rules fallback to suggest requirements and match
            answers. Review the suggestions before approval. Copy email drafts into your own mail app to send
            them.
          </p>
          <div className="form-actions">
            <button className="btn primary" onClick={() => setAbout(false)}>
              Got it <Check size={16} />
            </button>
          </div>
        </Modal>
      )}
      <div className={'toast' + (toast ? ' visible' : '')} role="status">
        {toast && (
          <>
            <Check size={17} />
            {toast}
            <button aria-label="Dismiss" onClick={() => setToast('')}>
              <X size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
