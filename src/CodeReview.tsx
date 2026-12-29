import { useEffect, useRef, useState } from 'react'
import { Archive, CornerDownRight, Github, ScanLine, Trash2 } from 'lucide-react'
import type { Project } from './model'
import type { CodeEvidence as Evidence, ScanSummary as Summary } from './requirementMatcher'
import { CodebaseUpload } from './CodebaseUpload'
import { GitHubMcp } from './GitHubMcp'
import { RequirementVerification } from './RequirementVerification'
import './codeReview.css'

type Source = Summary['source']
export type CodeScan = { evidence: readonly Evidence[]; summary: Summary }
const noEvidence: readonly Evidence[] = []
const sourceOptions = [
  { id: 'zip', label: 'ZIP archive', icon: Archive },
  { id: 'github', label: 'GitHub MCP', icon: Github },
] as const

export function CodeReview({ project, scan, onChange }: {
  project: Project
  scan: CodeScan | null
  onChange: (scan: CodeScan | null) => void
}) {
  const [source, setSource] = useState<Source>(scan?.summary.source ?? 'zip')
  // Changing sources, clearing, or leaving this page invalidates callbacks from that old scan.
  const generation = useRef(0)
  const [revision, setRevision] = useState(0)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  function reset(next: Source) {
    generation.current += 1
    setRevision(generation.current)
    setSource(next)
    onChange(null)
  }
  function accept(evidence: Evidence[], summary: Summary) {
    if (mounted.current && revision === generation.current && summary.source === source) {
      onChange({ evidence, summary })
    }
  }
  return (
    <div className="code-review">
      <header className="code-review-intro">
        <div className="code-review-emblem"><ScanLine aria-hidden="true" size={23} /></div>
        <div>
          <div className="code-review-kicker">Delivery review</div>
          <h2>Code verification</h2>
          <p>Compare a project’s code with its scope, one requirement at a time.</p>
        </div>
      </header>
      <section className="code-review-source" aria-labelledby="code-source-title">
        <div className="code-review-source-head">
          <div>
            <div className="code-review-kicker">01 / Source</div>
            <h3 id="code-source-title">Choose your code source</h3>
          </div>
          <div role="group" aria-label="Code source" className="code-review-switch">
            {sourceOptions.map(({id, label, icon: Icon}) => (
              <button key={id} type="button" aria-pressed={id === source}
                onClick={() => { if (id !== source) reset(id) }}>
                <Icon aria-hidden="true" size={16} /> {label}
              </button>
            ))}
          </div>
        </div>
        <div className="code-review-input" key={source + revision}>
          {source === 'zip' ? <CodebaseUpload loadedSummary={scan?.summary.source === 'zip' ? scan.summary : null} onScan={accept} onScanStart={() => onChange(null)} /> : <GitHubMcp onScan={accept} onScanStart={() => onChange(null)} />}
        </div>
        <div className="code-review-lifecycle">
          <span><CornerDownRight aria-hidden="true" size={15} /> Evidence stays in this workspace only until you close the project or reload.</span>
          {scan && <button className="btn small" type="button" onClick={() => reset(source)}>
            <Trash2 aria-hidden="true" size={15} /> Clear scan
          </button>}
        </div>
      </section>
      <div className="code-review-report">
        <div className="code-review-kicker">02 / Evidence</div>
        <RequirementVerification project={project} evidence={scan?.evidence ?? noEvidence} summary={scan?.summary ?? null} />
      </div>
    </div>
  )
}
