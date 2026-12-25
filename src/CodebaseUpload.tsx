import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { FileArchive, FolderUp, GripVertical } from 'lucide-react'
import bakerySampleUrl from './assets/bakery-sample.zip?url'
import { scanLimits, type SourceEvidence, type ZipScanResult, type ZipScanSummary } from './codebaseScan'
import './codebaseUpload.css'

type Props = {
  onScan: (evidence: SourceEvidence[], summary: ZipScanSummary) => void
  onScanStart?: () => void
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

export function CodebaseUpload({onScan,onScanStart}: Props) {
  const id = useId(), input = useRef<HTMLInputElement>(null), active = useRef<Job | null>(null)
  const [phase,setPhase] = useState<'idle'|'loading'|'reading'|'done'|'error'>('idle')
  const [notice,setNotice] = useState('')
  const [over,setOver] = useState(false)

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
    setPhase('loading'); setNotice('Opening the bakery sample…')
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
      setPhase('error')
      setNotice('Nothing loaded. Drop one source ZIP or the bakery sample card here.')
    }
  }
  const busy = phase === 'loading' || phase === 'reading'
  return <section className="codebase-upload" aria-labelledby={id+'-title'}>
    <div className="codebase-upload-heading"><FileArchive aria-hidden="true" size={21}/><h3 id={id+'-title'}>Scan a source ZIP</h3></div>
    <p>The scan stays in this browser. It reads source without running code or uploading your archive.</p>
    <div className="zip-pair">
      <div className="zip-sample" draggable data-bakery-sample=""
        onDragStart={e => { e.dataTransfer.effectAllowed='copy'; e.dataTransfer.setData(sampleType, sampleMarker) }}
        onDragEnd={() => setOver(false)}>
        <div className="zip-sample-head"><span className="code-review-kicker">Bakery tutorial</span><GripVertical size={17} aria-hidden="true" /></div>
        <strong>{sampleName}</strong>
        <p>A working product catalog, but no contact form or Stripe checkout. Scan the demo to find these gaps without downloading or uploading anything.</p>
        <button type="button" className="btn small guide-use" onClick={() => void loadSample()}>Use demo ZIP</button>
      </div>
      <div className={'zip-drop'+(over?' zip-drop-active':'')} role="group" aria-label="Source ZIP drop zone" data-zip-dropzone=""
        onDragOver={e => { e.preventDefault(); const accept=acceptsDrop(e.dataTransfer); e.dataTransfer.dropEffect=accept?'copy':'none'; setOver(accept) }}
        onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setOver(false) }}
        onDrop={drop}>
        <FolderUp size={22} aria-hidden="true" />
        <strong>Drop a ZIP here</strong>
        <p>Drag the bakery tutorial card here or choose a source-only ZIP from your device (up to 12 MiB).</p>
        <button type="button" className="btn small" onClick={() => input.current?.click()}>Choose ZIP</button>
        <input hidden ref={input} aria-label="Source ZIP" type="file" accept=".zip,application/zip"
          onChange={e => { read(e.currentTarget.files?.[0]); e.currentTarget.value='' }}/>
      </div>
    </div>
    <div className="zip-scan-feedback">
      <p role="status" aria-live="polite" className={phase === 'error' ? 'codebase-upload-error' : undefined}>{notice}</p>
      {busy && <button type="button" className="btn small flat" onClick={() => { stop(); setPhase('idle'); setNotice('Scan cancelled.') }}>Cancel scan</button>}
    </div>
  </section>
}
