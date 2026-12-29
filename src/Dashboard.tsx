import { useRef, useState } from 'react'
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Clock3,
  FolderSearch,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { dateLabel, distance, pathFor, type ProjectSummary } from './model'
import { activityIcons, Badge, Modal, ProjectIcon } from './shared'
import { Form } from './Forms'
import { messageOf } from './api'
import './dashboard.css'

export const categories = ['All projects', 'In review', 'Ready for approval', 'Approved'] as const
type Filter = (typeof categories)[number]
export type View = 'dashboard' | 'starred' | 'activity'
export type Stars = { starred: string[]; toggle: (id: string) => void }

function Summary({
  projects,
  filter,
  change,
}: {
  projects: ProjectSummary[]
  filter: Filter
  change: (filter: Filter) => void
}) {
  return (
    <div className="stats" role="group" aria-label="Filter by project status">
      {categories.map((label, index) => {
        const count = projects.filter((p) => label === categories[0] || p.status === label).length
        return (
          <button
            key={label}
            className={'stat stat-' + index}
            aria-pressed={filter === label}
            onClick={() => change(filter === label ? categories[0] : label)}
          >
            <span>{index === 0 ? 'Total projects' : label}</span>
            <strong>{count}</strong>
            <Form index={index} />
          </button>
        )
      })}
    </div>
  )
}

function Folders() {
  return (
    <div className="folder-art" aria-hidden="true">
      <div className="dossier">
        <i className="back" />
        <i className="sheet two" />
        <i className="sheet" />
        <i className="cover" />
      </div>
      <span className="glint" /> <span className="glint small" />
    </div>
  )
}

function ProjectRow({ p, starred, toggle, requestDelete, busy }: { p: ProjectSummary; requestDelete: (p: ProjectSummary) => void; busy: boolean } & Stars) {
  const marked = starred.includes(p.id)
  return (
    <article className="project-card">
      <a href={pathFor(p)} title={p.name} className="card-link">
        <div className="card-name">
          <ProjectIcon name={p.name} size={39} />
          <div>
            <h3>{p.name}</h3>
            <span>{p.client || 'No client name'}</span>
          </div>
        </div>
        <div className="card-status">
          <Badge status={p.status} />
        </div>
        <div className="card-progress">
          <div className="between">
            <span>Confirmed</span>
            <strong>
              {p.total - p.open} / {p.total}
            </strong>
          </div>
          <div aria-hidden="true" className="track">
            <div style={{ width: ((p.total - p.open) / (p.total || 1)) * 100 + '%' }} />
          </div>
        </div>
        <div className="card-detail">
          {p.open
            ? p.open + ' open question' + (p.open === 1 ? '' : 's')
            : p.status === 'Approved'
              ? 'Scope v' + p.version
              : 'No open questions'}
        </div>
        <time className="ago" title={dateLabel(p.updated)} dateTime={new Date(p.updated).toISOString()}>
          {distance(p.updated)}
        </time>
        <ArrowUpRight size={16} className="card-go" />
      </a>
      <div className="project-row-actions">
      <button
        className="icon-btn favorite"
        title={marked ? 'Remove from starred' : 'Add to starred'}
        aria-label={(marked ? 'Unstar ' : 'Star ') + p.name}
        aria-pressed={marked}
        onClick={() => toggle(p.id)}
      >
        <Star size={17} fill={marked ? 'currentColor' : 'none'} />
      </button>
      <button type="button" className="icon-btn project-delete" title="Delete project"
        aria-label={'Delete project ' + p.name} disabled={busy} onClick={() => requestDelete(p)}>
        <Trash2 size={17} aria-hidden="true" />
      </button>
      </div>
    </article>
  )
}

function Timeline({ projects, full }: { projects: ProjectSummary[]; full: boolean }) {
  const timeline = projects.flatMap((p) => p.history.map((h) => ({ p, h }))).sort((a, b) => b.h.at - a.h.at)
  if (!timeline.length)
    return full ? (
      <div className="empty">
        <Clock3 size={28} />
        <h3>No activity yet</h3>
        <p>Project updates will appear here once you create a project.</p>
      </div>
    ) : null
  return (
    <section className="timeline">
      {!full && (
        <div className="between dash-section">
          <h2>Recent activity</h2>
          <a className="inline-link" href="#/dashboard/activity">
            View all <ChevronRight size={15} />
          </a>
        </div>
      )}
      <div className="timeline-list">
        {timeline.slice(0, full ? undefined : 4).map(({ p, h }, i) => {
          const Icon = activityIcons[h.type]
          return (
            <a key={i} className="activity-row" href={pathFor(p, 'history')}>
              <span className={'event-icon event-' + h.type}>
                <Icon size={17} />
              </span>
              <span className="event-name">{h.title}</span>
              <span className="event-project">{p.name}</span>
              <time className="ago" title={dateLabel(h.at)} dateTime={new Date(h.at).toISOString()}>
                {distance(h.at)}
              </time>
              <ChevronRight size={15} />
            </a>
          )
        })}
      </div>
    </section>
  )
}

function FirstProject({ create }: { create: () => void }) {
  return (
    <div className="empty first-project">
      <Folders />
      <h2>No projects yet</h2>
      <p>
        Start with a client email or meeting notes. BriefReady will pull out the requirements and flag open
        questions.
      </p>
      <button className="btn primary" onClick={create}>
        <Plus size={17} />
        Create your first project
      </button>
    </div>
  )
}

export function Dashboard({
  projects,
  view,
  create,
  stars,
  removeProject,
  busy,
}: {
  projects: ProjectSummary[]
  view: View
  create: () => void
  stars: Stars
  removeProject: (p: ProjectSummary) => Promise<void>
  busy: boolean
}) {
  const [selectedDelete, setSelectedDelete] = useState<ProjectSummary>()
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)
  const requestDelete = (p: ProjectSummary) => { setDeleteError(''); setSelectedDelete(p) }
  const closeDelete = () => { if (!deletingRef.current) setSelectedDelete(undefined) }
  async function confirmDelete() {
    if (!selectedDelete || deletingRef.current || busy) return
    deletingRef.current = true
    setDeleting(true)
    setDeleteError('')
    try {
      await removeProject(selectedDelete)
      setSelectedDelete(undefined)
    } catch (error) {
      setDeleteError(messageOf(error))
    } finally {
      deletingRef.current = false
      setDeleting(false)
    }
  }
  const [filter, setFilter] = useState<Filter>('All projects')
  const [sort, setSort] = useState('Last updated')
  const [grid, setGrid] = useState(() => {
    try {
      return localStorage.getItem('br:layout') === 'grid'
    } catch {
      return false
    }
  })
  const changeLayout = (toGrid: boolean) => {
    setGrid(toGrid)
    try {
      localStorage.setItem('br:layout', toGrid ? 'grid' : 'list')
    } catch {
      /* Keep this session's choice. */
    }
  }
  const [search, setSearch] = useState('')
  const dashboard = view === 'dashboard'
  const pool = projects.filter((p) => view !== 'starred' || stars.starred.includes(p.id))
  const filtered = pool.filter(
    (p) =>
      (filter === categories[0] || p.status === filter) &&
      (p.name + ' ' + p.client).toLowerCase().includes(search.trim().toLowerCase()),
  )
  filtered.sort((a, b) =>
    sort === 'Project name'
      ? a.name.localeCompare(b.name)
      : sort === 'Open questions'
        ? b.open - a.open
        : b.updated - a.updated,
  )
  const title = dashboard ? 'Project overview' : view === 'starred' ? 'Starred projects' : 'Activity'
  return (
    <div className="dash wrap" id="workspace">
      <div className="between dash-head">
        <div>
          <h1>{title}</h1>
          <p>
            {dashboard
              ? 'Track client briefs, open questions, and scope approvals.'
              : view === 'starred'
                ? 'Quick access to the projects you’ve starred.'
                : 'Recent changes across all your projects.'}
          </p>
        </div>
        <button className="btn primary" onClick={create}>
          <Plus size={18} /> New project
        </button>
      </div>
      {dashboard && <Summary projects={projects} filter={filter} change={setFilter} />}
      {selectedDelete && (
        <Modal title="Delete project?" onClose={closeDelete}>
          <p className="body-copy">Delete <strong>{selectedDelete.name}</strong>{selectedDelete.client ? ' (' + selectedDelete.client + ')' : ''} from this browser? Its brief, requirements, approvals and history will be permanently removed. Files you have already downloaded will stay on your device.</p>
          <p className="helper">Last updated: {dateLabel(selectedDelete.updated)}. This cannot be undone.</p>
          {deleteError && <p className="error" role="alert">{deleteError}</p>}
          <div className="form-actions">
            <button type="button" autoFocus className="btn" disabled={deleting} onClick={closeDelete}>Cancel</button>
            <button type="button" className="btn danger" disabled={deleting || busy} onClick={() => void confirmDelete()}>
              <Trash2 size={16} />{deleting ? 'Deleting…' : 'Delete project'}
            </button>
          </div>
        </Modal>
      )}

      {view === 'activity' ? (
        <Timeline projects={projects} full />
      ) : (
        <>
          <section aria-label="Projects">
            <div className="between dash-section">
              <div className="list-heading">
                <h2>{filter === 'All projects' ? 'Projects' : filter}</h2>
                <span className="list-count" aria-live="polite">
                  {filtered.length}
                </span>
                {filter !== 'All projects' && (
                  <button
                    className="icon-btn clear-filter"
                    aria-label="Clear status filter"
                    onClick={() => setFilter('All projects')}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              {pool.length > 0 && (
                <div className="dash-tools">
                  <div className="dash-search">
                    <Search size={16} />
                    <input
                      type="search"
                      aria-label="Search projects"
                      autoComplete="off"
                      placeholder="Search…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="sort-picker">
                    <ArrowDownWideNarrow size={16} />
                    <span>{sort}</span>
                    <ChevronDown size={14} />
                    <select
                      aria-label="Sort projects"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option>Last updated</option>
                      <option>Project name</option>
                      <option>Open questions</option>
                    </select>
                  </div>
                  <div className="display-toggle" role="group" aria-label="Display projects">
                    <button aria-label="List view" aria-pressed={!grid} onClick={() => changeLayout(false)}>
                      <List size={17} />
                    </button>
                    <button aria-label="Grid view" aria-pressed={grid} onClick={() => changeLayout(true)}>
                      <LayoutGrid size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
            {!pool.length &&
              (dashboard ? (
                <FirstProject create={create} />
              ) : (
                <div className="empty">
                  <Star size={28} />
                  <h3>No starred projects</h3>
                  <p>Use the star next to a project to keep it here.</p>
                  <a className="inline-link" href="#/dashboard">
                    Browse projects <ChevronRight size={15} />
                  </a>
                </div>
              ))}
            {pool.length > 0 &&
              (filtered.length ? (
                <div className={grid ? 'project-grid' : 'project-list'}>
                  {!grid && (
                    <div className="list-header" aria-hidden="true">
                      <span>Project</span>
                      <span>Status</span>
                      <span>Confirmed</span>
                      <span>Scope</span>
                      <span>Updated</span>
                    </div>
                  )}
                  {filtered.map((p) => (
                    <ProjectRow key={p.id} p={p} {...stars} requestDelete={requestDelete} busy={busy || deleting} />
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <FolderSearch size={27} />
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
              ))}
          </section>
          {dashboard && <Timeline projects={projects} full={false} />}
        </>
      )}
    </div>
  )
}
