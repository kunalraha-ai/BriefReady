import { useEffect, useId, useRef, useState } from 'react'
import { FileArchive, FolderUp } from 'lucide-react'
import { scanLimits, type SourceEvidence, type ZipScanResult, type ZipScanSummary } from './codebaseScan'
import './codebaseUpload.css'

type Props = {
  onScan: (evidence: SourceEvidence[], summary: ZipScanSummary) => void
  onScanStart?: () => void
}
type Reply = {ok: true; result: ZipScanResult} | {ok: false; message: string}

export function CodebaseUpload({onScan,onScanStart}: Props) {
  const id = useId(), input = useRef<HTMLInputElement>(null), active = useRef<Worker | null>(null)
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [phase,setPhase] = useState<'idle'|'reading'|'done'|'error'>('idle')
  const [notice,setNotice] = useState('')
  function stop() { if (timeout.current) clearTimeout(timeout.current); active.current?.terminate(); active.current = null }
  useEffect(() => stop, [])
  function read(file?: File) {
    if (!file) return
    stop(); onScanStart?.()
    if (file.size > scanLimits.archiveBytes) { setPhase('error'); setNotice('This ZIP is larger than 12 MiB. Remove dependencies and build output, or choose a smaller project.'); return }
    if (!/\.zip$/i.test(file.name)) { setPhase('error'); setNotice('Choose a .zip archive containing source files.'); return }
    setPhase('reading'); setNotice('Reading source in your browser…')
    try {
      const worker = new Worker(new URL('./codebaseScan.worker.ts',import.meta.url), {type:'module'})
      active.current = worker
      const fail = (message:string) => {
        if (active.current !== worker) return
        stop(); setNotice(message); setPhase('error')
      }
      worker.onerror = () => fail('The browser could not start or finish the isolated ZIP scan.')
      worker.onmessageerror = () => fail('The isolated scan returned an unreadable result.')
      worker.onmessage = ({data}:MessageEvent<Reply>) => {
        if (active.current !== worker) return
        if (!data.ok) return fail(data.message)
        stop()
        const {evidence,summary} = data.result
        onScan(evidence,summary); setPhase('done')
        setNotice(evidence.length ? summary.label + ': read ' + summary.filesScanned + ' source file(s); skipped ' + summary.filesSkipped + '.'
          : summary.label + ': no reviewable source lines found; ' + summary.filesSkipped + ' file(s) skipped.')
      }
      timeout.current = setTimeout(() => fail('The scan timed out. Try a smaller source-only ZIP.'), 15000)
      worker.postMessage(file)
    } catch {
      stop(); setPhase('error'); setNotice('This browser does not support the isolated ZIP scan.')
    }
  }
  return <section className="codebase-upload" aria-labelledby={id+'-title'}>
    <div className="codebase-upload-heading"><FileArchive aria-hidden="true" size={21}/><h3 id={id+'-title'}>Scan a source ZIP</h3></div>
    <p>Choose a source-only ZIP, up to 12 MiB. The scan stays in this browser. It reads text without running code or uploading your archive.</p>
    <div className="row"><button type="button" className="btn small" onClick={() => input.current?.click()}><FolderUp size={16} aria-hidden="true"/> Choose ZIP</button>
    <input hidden ref={input} aria-label="Source ZIP" type="file" accept=".zip,application/zip" onChange={e => { read(e.currentTarget.files?.[0]); e.currentTarget.value='' }}/>
    {phase === 'reading' && <button type="button" className="btn small flat" onClick={() => { stop(); setPhase('idle'); setNotice('Scan cancelled.') }}>Cancel scan</button>}</div>
    <p role="status" aria-live="polite" className={phase === 'error' ? 'codebase-upload-error' : undefined}>{notice}</p>
  </section>
}
