import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { ArrowRight, CheckCircle2, FileArchive, FolderUp, LoaderCircle, AlertCircle } from 'lucide-react'
import bakerySampleUrl from './assets/bakery-sample.zip?url'
import { scanLimits, type SourceEvidence, type ZipScanResult, type ZipScanSummary } from './codebaseScan'
import './codebaseUpload.css'

type Props = {
  onScan: (evidence: SourceEvidence[], summary: ZipScanSummary) => void
  onScanStart?: () => void
  loadedSummary: Pick<ZipScanSummary, "label" | "filesScanned" | "filesSkipped"> | null
}
type Reply = {ok: true; result: ZipScanResult} | {ok: false; message: string}
type Job = { controller: AbortController; worker?: Worker; timer?: ReturnType<typeof setTimeout> }
const sampleName = 'bakery-sample.zip'
const sampleType = 'application/x-briefready-bakery-sample'
const sampleMarker = 'bakery-sample-v1'
const tooLarge = 'This ZIP is larger than 12 MiB. Remove dependencies and build output, or choose a smaller project.'

// Only this bundled asset may be fetched: never interpret dragged text/URLs as archive sources.
async function fetchSample(signal: AbortSignal): Promise<File> {
  const response = await fetch(bakerySampleUrl, { signal, mode: 'same-origin', credentials: 'omit', redirect: 'error' })
  if (!response.ok || !response.body) throw new Error('Sample unavailable')
  if (Number(response.headers.get('Content-Length')) > scanLimits.archiveBytes) throw new Error('Sample too large')
  const reader = response.body.getReader()
  const chunks: ArrayBuffer[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > scanLimits.archiveBytes) throw new Error('Sample too large')
      chunks.push(value.slice().buffer)
    }
  } finally { reader.releaseLock() }
  return new File(chunks, sampleName, { type: 'application/zip' })
}

function acceptsDrop(transfer: DataTransfer) {
  return Array.from(transfer.types).some(t => t === 'Files' || t === sampleType)
}
function dispose(job: Job | null) {
  if (!job) return
  job.controller.abort()
  if (job.timer !== undefined) clearTimeout(job.timer)
  job.worker?.terminate()
}

export function CodebaseUpload({onScan,onScanStart,loadedSummary}: Props) {
  const id = useId(), input = useRef<HTMLInputElement>(null), active = useRef<Job | null>(null)
  const [phase,setPhase] = useState<'idle'|'loading'|'reading'|'done'|'error'>('idle')
  const [notice,setNotice] = useState('')
  const [over,setOver] = useState(false)
  const [pendingName,setPendingName] = useState('')

  useEffect(() => () => {
    const job = active.current
    active.current = null
    dispose(job)
  }, [])

  function stop() {
    const job = active.current
    active.current = null
    dispose(job)
  }
  function begin() {
    stop()
    const job: Job = {controller:new AbortController()}
    active.current = job
    onScanStart?.()
    return job
  }
  function fail(job: Job, message: string) {
    if (active.current !== job) return
    stop(); setNotice(message); setPhase('error')
  }
  function scan(file: File, job: Job) {
    if (active.current !== job) return
    setPendingName(file.name.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,100) || 'Source ZIP')
    if (file.size > scanLimits.archiveBytes) return fail(job, tooLarge)
    if (!/\.zip$/i.test(file.name)) return fail(job, 'Choose a .zip archive containing source files.')
    if (job.timer !== undefined) clearTimeout(job.timer)
    setPhase('reading'); setNotice('Reading source in your browser…')
    try {
      const worker = new Worker(new URL('./codebaseScan.worker.ts',import.meta.url), {type:'module'})
      job.worker = worker
      worker.onerror = () => fail(job, 'The browser could not start or finish the isolated ZIP scan.')
      worker.onmessageerror = () => fail(job, 'The isolated scan returned an unreadable result.')
      worker.onmessage = ({data}:MessageEvent<Reply>) => {
        if (active.current !== job) return
        if (!data.ok) return fail(job, data.message)
        stop()
        const {evidence,summary} = data.result
        onScan(evidence,summary); setPhase('done')
        setNotice(evidence.length ? summary.label + ': read ' + summary.filesScanned + ' source file(s); skipped ' + summary.filesSkipped + '.'
          : summary.label + ': no reviewable source lines found; ' + summary.filesSkipped + ' file(s) skipped.')
      }
      job.timer = setTimeout(() => fail(job, 'The scan timed out. Try a smaller source-only ZIP.'), 15000)
      worker.postMessage(file)
    } catch {
      fail(job, 'This browser does not support the isolated ZIP scan.')
    }
  }
  function read(file?: File) {
    if (file) scan(file, begin())
  }
  async function loadSample() {
    const job = begin()
    setPendingName(sampleName); setPhase('loading'); setNotice('Opening the bakery sample…')
    job.timer = setTimeout(() => fail(job, 'The sample took too long to load. Try again or choose your own ZIP.'), 15000)
    try { scan(await fetchSample(job.controller.signal), job) }
    catch { fail(job, 'The bakery sample could not be loaded. Try again or choose your own ZIP.') }
  }
  function drop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setOver(false)
    const data = e.dataTransfer
    if (data.files.length === 1) { read(data.files[0]); return }
    if (!data.files.length && data.getData(sampleType) === sampleMarker) { void loadSample(); return }
    if (!active.current) {
      if (!loadedSummary) { setPendingName(''); setPhase('error') }
      setNotice(loadedSummary ? 'Previous ZIP is still loaded. Drop one source ZIP or the bakery ZIP folder here to replace it.' : 'Nothing loaded. Drop one source ZIP or the bakery ZIP folder here.')
    }
  }
  const busy = phase === 'loading' || phase === 'reading'
  const loaded = !busy && loadedSummary !== null
  const failed = !loaded && phase === 'error'
  return <section className="codebase-upload" aria-labelledby={id+'-title'}>
    <div className="codebase-upload-heading"><FileArchive aria-hidden="true" size={21}/><h3 id={id+'-title'}>Scan a source ZIP</h3></div>
    <p>The scan stays in this browser. It reads source without running code or uploading your archive.</p>
    <div className="zip-pair">
      <div className="zip-sample">
        <span className="code-review-kicker">Bakery tutorial</span>
        <button type="button" className="zip-folder" draggable data-bakery-sample=""
          aria-label="Open bakery-sample.zip" title="Drag the ZIP folder, or click to scan"
          onClick={() => void loadSample()}
          onDragStart={e => { e.dataTransfer.effectAllowed='copy'; e.dataTransfer.setData(sampleType, sampleMarker) }}
          onDragEnd={() => setOver(false)}>
          <svg className="zip-folder-icon" viewBox="0 0 112 86" width="112" height="86" aria-hidden="true" focusable="false">
            <path d="M9 20a7 7 0 0 1 7-7h23l9 9h48a7 7 0 0 1 7 7v43a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7Z" fill="#d89729" stroke="#bf7c19" strokeWidth="2"/>
            <path d="M9 32a7 7 0 0 1 7-7h80a7 7 0 0 1 7 7v36a7 7 0 0 1-7 7H16a7 7 0 0 1-7-7Z" fill="#ffcf70" stroke="#d89729" strokeWidth="1.5"/>
            <path d="M14 35h83M15 69h81" stroke="#f8b94c" strokeWidth="1.5"/>
            <path d="M52 19h10v43H52z" fill="#655b52"/>
            <path d="M51 21h6m1 5h6m-13 5h6m1 5h6m-13 5h6m1 5h6m-13 5h6m1 5h6" stroke="#fff5d7" strokeWidth="3" strokeLinecap="square"/>
            <rect x="51" y="56" width="12" height="9" rx="2.5" fill="#66584a" stroke="#fff3c7" strokeWidth="1.2"/>
            <path d="M54 65h6l2 10a3 3 0 0 1-3 4h-4a3 3 0 0 1-3-4Z" fill="#6f6255" stroke="#4c4238" strokeWidth="1.2"/>
            <rect x="55" y="69" width="4" height="5" rx="1" fill="#ffe0a3"/>
            <rect x="76" y="48" width="22" height="16" rx="4" fill="#fff9e9" stroke="#d99832"/>
            <text x="87" y="59" textAnchor="middle" fontSize="9" fontWeight="800" fill="#945d19" fontFamily="Inter, sans-serif">ZIP</text>
          </svg>
          <strong>{sampleName}</strong>
        </button>
        <p>A working product catalog, but no contact form or Stripe checkout.</p>
        <small className="zip-tap-hint">Click or tap the folder to scan it, too.</small>
      </div>
      <div className="zip-direction" aria-hidden="true">
        <span>Drag this here</span>
        <ArrowRight size={32} strokeWidth={2.3}/>
      </div>
      <div className={'zip-drop'+(loaded?' zip-drop-loaded':failed?' zip-drop-failed':busy?' zip-drop-reading':'')+(over?' zip-drop-active':'')} data-zip-state={busy?'scanning':loaded?'loaded':failed?'error':'empty'} role="group" aria-label="Source ZIP drop zone" data-zip-dropzone=""
        onDragOver={e => { e.preventDefault(); const accept=acceptsDrop(e.dataTransfer); e.dataTransfer.dropEffect=accept?'copy':'none'; setOver(accept) }}
        onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setOver(false) }}
        onDrop={drop}>
        {loaded ? <>
          <span className="zip-received-icon"><FileArchive size={34} aria-hidden="true"/><CheckCircle2 size={19} className="zip-received-check" aria-hidden="true"/></span>
          <strong className="zip-state-label">ZIP loaded</strong>
          <strong className="zip-received-name">{loadedSummary.label}</strong>
          <p>{loadedSummary.filesScanned} source file(s) scanned · {loadedSummary.filesSkipped} skipped. Drop another ZIP here to replace it.</p>
        </> : busy ? <>
          <span className="zip-received-icon"><FileArchive size={34} aria-hidden="true"/><LoaderCircle size={19} className="zip-reading-spinner" aria-hidden="true"/></span>
          <strong>{phase === 'loading' ? 'Loading ZIP…' : 'Scanning ZIP…'}</strong>
          <strong className="zip-received-name">{pendingName}</strong>
          <p>Reading source locally in your browser.</p>
        </> : failed ? <>
          <AlertCircle size={24} aria-hidden="true"/>
          <strong>ZIP not loaded</strong>
          {pendingName && <strong className="zip-received-name">{pendingName}</strong>}
          <p>Drop another source ZIP or choose a replacement.</p>
        </> : <>
          <FolderUp size={22} aria-hidden="true" />
          <strong>Drop a ZIP here</strong>
          <p>Drag the bakery ZIP folder here or choose a source-only ZIP from your device (up to 12 MiB).</p>
        </>}
        <button type="button" className="btn small" onClick={() => input.current?.click()}>{loaded || busy ? 'Replace ZIP' : 'Choose ZIP'}</button>
        <input hidden ref={input} aria-label="Source ZIP" type="file" accept=".zip,application/zip"
          onChange={e => { read(e.currentTarget.files?.[0]); e.currentTarget.value='' }}/>
      </div>
    </div>
    <div className="zip-scan-feedback">
      <p role="status" aria-live="polite" className={phase === 'error' ? 'codebase-upload-error' : undefined}>{notice}</p>
      {busy && <button type="button" className="btn small flat" onClick={() => { stop(); setPendingName(''); setPhase('idle'); setNotice('Scan cancelled.') }}>Cancel scan</button>}
    </div>
  </section>
}
