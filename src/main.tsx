import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CalendarDays,
  Check,
  CircleHelp,
  LoaderCircle,
  Plus,
  Sparkles,
  X,
  ChevronRight,
  PanelLeft,
  Menu,
  Star,
  Search,
  LayoutDashboard,
  Activity,
  HardDrive,
  Keyboard,
  PlayCircle,
  CornerDownLeft,
  ChevronDown,
} from 'lucide-react'
import './base.css'
import Landing, { Demo } from './Landing'
import { pathFor, type Project, type ProjectSummary, type Section } from './model'
import { Brand, Modal, ProjectIcon } from './shared'
import { createProject, messageOf, useWorkspace } from './api'
import { Dashboard, type View } from './Dashboard'
import { listProjects } from './database'
import { Workspace } from './Workspace'
import { demoBrief, isBakeryBrief, TutorialTip } from './Tutorial'
import './workspace.css'

function NewProject({ add, close, bakery = false }: { add: (p: Project) => void; close: () => void; bakery?: boolean }) {
  const [name, setName] = useState(bakery ? 'Bakery website' : '')
  const [client, setClient] = useState(bakery ? 'Alex' : '')
  const [brief, setBrief] = useState(bakery ? demoBrief : '')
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
    <Modal title="New project" onClose={cancel}>
      {!running && (
        <TutorialTip
          page="create"
          bakery={isBakeryBrief(brief)}
          onUseExample={(text) => {
            setName((old) => old || 'Bakery website')
            setClient((old) => old || 'Alex')
            setBrief(text)
            setError('')
          }}
        />
      )}
      <form onSubmit={submit} className="form-stack">
        <div className="new-fields">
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
        </div>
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
            : 'AI suggests requirements from your brief. If AI is unavailable, BriefReady uses built-in rules.'}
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

type Overlay = 'none' | 'bakery' | 'nav' | 'find' | 'create' | 'demo' | 'keys' | 'storage'

const nav = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['starred', 'Starred', Star],
  ['activity', 'Activity', Activity],
] as const
const shortcut = /Mac|iPhone|iPad/i.test(navigator.platform) ? '⌘' : 'Ctrl'
function Finder({
  projects,
  close,
  create,
}: {
  projects: ProjectSummary[]
  close: () => void
  create: () => void
}) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const found = projects.filter((p) =>
    (p.name + ' ' + p.client).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => {
    document.getElementById('found-' + index)?.scrollIntoView({ block: 'nearest' })
  }, [index])
  return (
    <Modal title="Find a project" onClose={close}>
      <div className="finder-input">
        <Search size={18} />
        <input
          type="search"
          ref={input}
          aria-label="Project or client name"
          placeholder="Search by project or client name…"
          value={query}
          onChange={(e) => {
            setIndex(0)
            setQuery(e.target.value)
          }}
          onKeyDown={(e) => {
            if (!found.length || e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              location.hash = pathFor(found[index])
              close()
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setIndex((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length)
            }
          }}
        />
      </div>
      <div className="finder-results">
        {found.map((p, i) => (
          <a
            key={p.id}
            id={'found-' + i}
            className={index === i ? 'selected' : ''}
            onFocus={() => setIndex(i)}
            onClick={close}
            href={pathFor(p)}
          >
            <ProjectIcon name={p.name} />
            <div>
              {p.name}
              <small>{p.client || p.status}</small>
            </div>
            {index === i ? <CornerDownLeft size={15} /> : <ChevronRight size={15} />}
          </a>
        ))}
        {!found.length && (
          <p className="helper" role="status">
            {projects.length ? 'No matching projects.' : 'Your projects will appear here.'}
          </p>
        )}
      </div>
      <button className="inline-link" onClick={create}>
        <Plus size={16} /> New project
      </button>
    </Modal>
  )
}

function usePreference<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (Array.isArray(initial) ? Array.isArray(saved) : typeof initial === typeof saved) return saved as T
    } catch {
      /* Local UI preferences are optional. */
    }
    return initial
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* Continue without saving preferences. */
    }
  }, [key, value])
  return [value, setValue] as const
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const [toast, setToast] = useState('')
  const [overlay, open] = useState<Overlay>(() => location.hash === '#/dashboard/bakery' ? 'bakery' : 'none')
  const [collapsed, collapse] = usePreference('br:collapsed', false)
  const [starred, setStarred] = usePreference<string[]>('br:starred', [])
  const [others, setOthers] = useState<ProjectSummary[]>([])
  const toggle = (id: string) =>
    setStarred((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]))
  const time = useRef<number | undefined>(undefined)
  const [, area, id, section] = route.split('/')
  const home = !['project', 'dashboard'].includes(area)
  const view: View = id === 'starred' || id === 'activity' ? id : 'dashboard'
  const pageName = nav.find((n) => n[0] === view)![1]
  const close = () => {
    open('none')
    if (location.hash === '#/dashboard/bakery') {
      history.replaceState(history.state, '', '#/dashboard')
      setRoute('#/dashboard')
    }
  }
  const notify = useCallback((msg: string) => {
    clearTimeout(time.current)
    setToast(msg)
    time.current = window.setTimeout(() => setToast(''), 3000)
  }, [])
  const { project, projects, loadError, retry, controls, removeProject } = useWorkspace(
    home,
    area === 'project' ? id : undefined,
    notify,
  )
  useEffect(() => {
    function onChange() {
      setRoute(location.hash)
      open(location.hash === '#/dashboard/bakery' ? 'bakery' : 'none')
      setToast('')
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  useEffect(() => {
    if (area !== 'project') return
    let live = true
    listProjects()
      .then((list) => {
        if (live) setOthers(list)
      })
      .catch(() => {
        if (live) setOthers([])
      })
    return () => {
      live = false
    }
  }, [area, id])
  const summaries = [...(projects ?? others)].sort((a, b) => b.updated - a.updated)
  useEffect(() => {
    if (home) return
    function hotkey(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.repeat ||
        e.isComposing
      )
        return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('find')
        return
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return
      if (e.key === '?' || e.key === '/' || e.key === 'n') {
        e.preventDefault()
        open(e.key === '?' ? 'keys' : e.key === '/' ? 'find' : 'create')
      }
    }
    window.addEventListener('keydown', hotkey)
    return () => window.removeEventListener('keydown', hotkey)
  }, [home])
  useLayoutEffect(() => {
    document.title = home
      ? 'BriefReady — From brief to clear scope'
      : (project ? project.name : pageName) + ' · BriefReady'
    const anchor = document.getElementById(route.slice(1))
    if (home && anchor) anchor.scrollIntoView()
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [route, home, pageName, project?.name])
  if (home) return <Landing />
  const create = () => open('create')
  const sidebar = (
    <div className="sidebar-content">
      <div className="sidebar-brand">
        <Brand />
      </div>
      <button className="quick-find" onClick={() => open('find')}>
        <Search size={17} /> Search <kbd>{shortcut} K</kbd>
      </button>
      <nav className="side-nav" aria-label="Workspace">
        <div className="side-label">Workspace</div>
        {nav.map(([key, name, Icon]) => (
          <a
            key={key}
            href={key === 'dashboard' ? '#/dashboard' : '#/dashboard/' + key}
            onClick={close}
            aria-current={area === 'dashboard' && key === view ? 'page' : undefined}
          >
            <Icon size={18} />
            {name}
            {key === 'starred' && starred.length > 0 && (
              <span className="star-count">{starred.length}</span>
            )}
          </a>
        ))}
      </nav>
      <div className="side-recent">
        <div className="side-label">
          Recent projects{' '}
          <button aria-label="Create a project" onClick={create}>
            <Plus size={16} />
          </button>
        </div>
        {summaries.slice(0, 6).map((p) => (
          <a
            key={p.id}
            title={p.name}
            aria-current={project?.id === p.id ? 'page' : undefined}
            onClick={close}
            href={pathFor(p)}
          >
            <ProjectIcon size={22} name={p.name} />
            <span>{p.name}</span>
          </a>
        ))}
        {summaries.length === 0 && <p>Your recent projects will appear here.</p>}
      </div>
      <div className="side-bottom">
        <button onClick={() => { location.hash = '#/dashboard/bakery' }}>
          <Sparkles size={18} />
          Try the bakery tutorial
        </button>
        <button onClick={() => open('demo')}>
          <PlayCircle size={18} />
          Watch demo
        </button>
        <button onClick={() => open('keys')}>
          <Keyboard size={18} />
          Keyboard shortcuts
        </button>
      </div>
      <button className="side-storage" onClick={() => open('storage')}>
        <span className="storage-icon">
          <HardDrive size={18} />
        </span>
        <span>
          My workspace<small>Browser storage</small>
        </span>
        <ChevronDown size={15} />
      </button>
    </div>
  )
  return (
    <div className={'app' + (collapsed ? ' minimized' : '')}>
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
      <aside className="sidebar">{sidebar}</aside>
      {overlay === 'nav' && (
        <Modal title={<Brand />} onClose={close}>
          {sidebar}
        </Modal>
      )}
      <div className="app-stage">
        <header className="app-header">
          <div className="wrap between">
            <div className="crumbs">
              <button
                className="icon-btn desktop-menu"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                onClick={() => collapse(!collapsed)}
              >
                <PanelLeft size={18} />
              </button>
              <button
                className="icon-btn phone-menu"
                aria-label="Open navigation"
                onClick={() => open('nav')}
              >
                <Menu size={20} />
              </button>
              <span className="crumb-separator" />
              {area === 'project' ? (
                <>
                  <a href="#/dashboard" className="back-home">
                    Dashboard
                  </a>
                  <ChevronRight size={14} />
                  <span className="crumb-name">{project?.name || 'Project'}</span>
                </>
              ) : (
                <>
                  <span className="crumb-parent">Workspace</span>
                  <ChevronRight className="crumb-parent" size={14} />
                  <span className="crumb-name">{pageName}</span>
                </>
              )}
            </div>
            <div className="header-actions">
              {project ? (
                <button
                  className="icon-btn project-star"
                  onClick={() => toggle(project.id)}
                  aria-label="Star project"
                  title="Star project"
                  aria-pressed={starred.includes(project.id)}
                >
                  <Star size={18} fill={starred.includes(project.id) ? 'currentColor' : 'none'} />
                </button>
              ) : (
                <span className="dash-date">
                  <CalendarDays size={16} />
                  {new Date().toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
              <button
                className="icon-btn phone-find"
                aria-label="Find a project"
                onClick={() => open('find')}
              >
                <Search size={18} />
              </button>
              <button
                className="icon-btn"
                aria-label="Workspace help"
                title="Workspace help"
                onClick={() => open('storage')}
              >
                <CircleHelp size={19} />
              </button>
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
              <a className="inline-link" href="#/dashboard">
                Back to dashboard
              </a>
            </section>
          ) : project ? (
            <Workspace key={project.id} p={project} section={section as Section} {...controls} />
          ) : projects && area === 'dashboard' ? (
            <Dashboard
              key={view}
              view={view}
              projects={projects}
              create={create}
              stars={{ starred, toggle }}
              removeProject={async (selected) => {
                await removeProject(selected)
                setStarred((old) => old.filter((id) => id !== selected.id))
                setOthers((old) => old.filter((p) => p.id !== selected.id))
                notify('Project deleted.')
              }}
              busy={controls.busy}
            />
          ) : (
            <div className="wrap server-state" role="status">
              <LoaderCircle size={20} className="loading" />
              Opening workspace…
            </div>
          )}
        </main>
      </div>
      {(overlay === 'create' || overlay === 'bakery') && (
        <NewProject
          bakery={overlay === 'bakery'}
          add={(p) => {
            close()
            location.hash = pathFor(p)
          }}
          close={close}
        />
      )}
      {overlay === 'find' && <Finder projects={summaries} close={close} create={create} />}
      {overlay === 'demo' && <Demo close={close} />}
      {overlay === 'keys' && (
        <Modal title="Keyboard shortcuts" onClose={close}>
          <div className="keyboard-help">
            {[
              ['Find a project', shortcut + ' K'],
              ['Quick search', '/'],
              ['New project', 'N'],
              ['Keyboard shortcuts', '?'],
              ['Close dialog', 'Esc'],
            ].map(([label, key]) => (
              <div key={label} className="between">
                {label}
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {overlay === 'storage' && (
        <Modal title="Your workspace" onClose={close}>
          <h3 className="help-title">Where projects are saved</h3>
          <p className="body-copy">
            This workspace uses IndexedDB in your browser. Projects stay on this device and browser profile.
            Download your checklist before clearing site data.
          </p>
          <h3 className="help-title">How analysis works</h3>
          <p className="body-copy">
            BriefReady sends your brief or reply to the analysis service. It uses Gnani Evon when available
            and falls back to rules. Check the evidence before approving the scope.
          </p>
          <h3 className="help-title">Working with email</h3>
          <p className="body-copy">
            Copy each draft to your email app to send it. Paste the client’s response into Replies to match
            their answers.
          </p>
          <div className="form-actions">
            <button className="btn flat" onClick={() => open('demo')}>
              <PlayCircle size={16} />
              Watch demo
            </button>
            <button className="btn primary" onClick={close}>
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
