import { useMemo, useState } from 'react'
import type { Project } from './model'
import { selectScope, verifyRequirements } from './requirementMatcher'
import type { CodeEvidence, FindingStatus, ScanSummary } from './requirementMatcher'
import './requirementVerification.css'

type Props = { project: Project; evidence: readonly CodeEvidence[]; summary: ScanSummary | null }
const labels: Record<FindingStatus, string> = {
  found: 'Evidence found', review: 'Needs review', 'not-located': 'Not located', 'not-scanned': 'Not scanned',
}
const kinds = { source: 'Source', test: 'Test or example', reference: 'Reference only' }
const perPage = 12

export function RequirementVerification(props: Props) {
  return <EvidenceReport key={props.project.id} {...props} />
}

function EvidenceReport({project, evidence, summary}: Props) {
  const [selected, setSelected] = useState('latest')
  const [filter, setFilter] = useState<FindingStatus|'all'>('all')
  const [page, setPage] = useState(0)
  const scope = useMemo(() => selectScope(project, selected), [project.requirements, project.approvals, selected])
  const report = useMemo(() => verifyRequirements(scope.requirements, evidence, summary), [scope.requirements, evidence, summary])
  const counts = {found:0, review:0, 'not-located':0, 'not-scanned':0}
  for (const row of report.findings) counts[row.status]++
  const rows = report.findings.filter(row => filter === 'all' || row.status === filter)
  const last = Math.max(0, Math.ceil(rows.length / perPage) - 1)
  const shown = Math.min(page, last)
  return <section className="rv-panel" aria-label="Requirement evidence">
    <header className="rv-heading"><div><p className="rv-eyebrow">Scope review</p><h3>Requirement evidence</h3>
      <p>Compare scope with code excerpts. A match is a reading aid, not proof the feature works.</p></div>
      <label>Scope to compare<select value={selected} aria-label="Scope to compare" onChange={e=>{setSelected(e.target.value);setPage(0);setFilter('all')}}>
        <option value="latest">{scope.approvals[0] ? 'Approved v'+scope.approvals[0].version+' (latest)' : 'Current working scope'}</option>
        {scope.approvals.slice(1).map(a => <option key={a.version} value={String(a.version)}>Approved v{a.version}</option>)}
        {!!scope.approvals.length && <option value="working">Current working scope</option>}
      </select></label>
    </header>
    {!summary ? <p className="rv-coverage"><strong>No source scanned yet.</strong> Import a supported ZIP or inspect a GitHub snapshot to begin.</p>
    : <div className="rv-coverage"><strong>{summary.source === 'zip' ? 'ZIP' : 'GitHub'} · {summary.label}</strong>
      <p>{summary.filesScanned} files scanned · {summary.filesSkipped} skipped · {report.indexedLines} source lines indexed. Results cover these excerpts only.</p>
      {(summary.truncated || report.clipped) && <p>Scan limits were reached. The report does not cover the entire source.</p>}
      {!!summary.limitations.length && <ul>{summary.limitations.map((message,i)=><li key={i}>{message}</li>)}</ul>}
    </div>}
    <div className="rv-controls"><div><strong>{scope.label}</strong><p>{report.findings.length} requirements compared{report.omittedRequirements ? ' · '+report.omittedRequirements+' beyond the comparison limit' : ''}</p></div>
      <label>Show<select aria-label="Filter evidence findings" value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setPage(0)}}>
        <option value="all">All findings</option>{(Object.keys(labels) as FindingStatus[]).map(status=><option key={status} value={status}>{labels[status]} ({counts[status]})</option>)}
      </select></label>
    </div>
    {!report.findings.length ? <p>No requirements in this scope. Add requirements to the working scope before comparing.</p>
    : !rows.length ? <p>No findings match this filter.</p> : <div className="rv-findings">
      {rows.slice(shown*perPage,(shown+1)*perPage).map((r,i)=><details key={scope.label+'-'+r.id+'-'+(shown*perPage+i)}>
        <summary><span className="rv-title"><small>{r.id}</small><b>{r.title}</b></span><span className={'rv-status rv-'+r.status}>{labels[r.status]}</span></summary>
        <div className="rv-details"><p>{r.reason}</p>{!!r.references.length && <ol aria-label="Source references">{r.references.map(ref=>
          <li key={ref.path+':'+ref.line}><div className="rv-location"><code>{ref.path}:{ref.line}</code><small>{kinds[ref.kind]}</small></div>
          <pre><code>{ref.text}</code></pre></li>)}</ol>}</div>
      </details>)}
    </div>}
    {last > 0 && <nav aria-label="Evidence report pages" className="rv-pages"><button type="button" disabled={shown===0} onClick={()=>setPage(shown-1)}>Previous</button>
      <span aria-live="polite">Page {shown+1} of {last+1}</span><button type="button" disabled={shown===last} onClick={()=>setPage(shown+1)}>Next</button></nav>}
  </section>
}
