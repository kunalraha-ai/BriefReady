// Static, in-memory ZIP32 reader. Uploaded bytes are never evaluated or written to disk.
export interface SourceEvidence { path: string; line: number; text: string }
export interface ZipScanSummary {
  source: 'zip'; label: string; filesScanned: number; filesSkipped: number
  truncated: boolean; limitations: string[]
}
export interface ZipScanResult { evidence: SourceEvidence[]; summary: ZipScanSummary }

export const scanLimits = {
  archiveBytes: 12 * 1024 * 1024, directoryEntries: 3000,
  scannedBytes: 8 * 1024 * 1024, fileBytes: 256 * 1024,
  linesPerFile: 160, entries: 2400, characters: 300000, snippetLength: 240,
} as const
const dec = new TextDecoder('utf-8', { fatal: true })
const unsafeChars = /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/
const excludedDirectory = /^(?:node_modules|vendor|dist|build|coverage|target|out|bower_components|__pycache__|__macosx|venv|virtualenv|site-packages|third_party|generated|secrets?|credentials?)$/i
const codeExt = /\.(?:[cm]?[jt]sx?|pyi?|go|rs|java|kt|kts|swift|rb|php|c|cc|cpp|h|hpp|cs|scala|vue|svelte|astro|dart|html?|css|scss|sass|less|sql|graphql|gql|sh|bash|ex|exs|lua)$/i
const secretName = /(?:^|[._-])(?:secrets?|credentials?|tokens?|private[-_]?keys?|passwords?|id_rsa|id_ed25519|service[-_]?account)(?:[._-]|$)/i
const secretValue = /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{30,})|(?:api[_-]?key|private[_-]?key|client[_-]?secret|access[_-]?token|password|secret[_-]?key|auth[_-]?token|authorization)['"]?\s*[:=]\s*['"][^'"\r\n]{5,}['"]/i
const secretUri = /[a-z][a-z\d+.-]*:\/\/[^\s\/@:]+:[^\s\/@]{3,}@/i
const binaryControl = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/
const bad = (msg: string): never => { throw new Error(msg) }
const malformed = (): never => bad('This ZIP is damaged or uses an unsupported archive format.')
type Member = { path: string; compressed: number; expanded: number; method: number; crc: number; start: number; entryEnd: number; header: number; directory: boolean; regular: boolean }
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i
  for (let b = 0; b < 8; b++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})
function checksum(bytes: Uint8Array) {
  let crc = -1
  for (const x of bytes) crc = crcTable[(crc ^ x) & 255] ^ (crc >>> 8)
  return (crc ^ -1) >>> 0
}
function entries(buf: ArrayBuffer): Member[] {
  if (buf.byteLength > scanLimits.archiveBytes) bad('ZIP limit: 12 MiB. Choose a smaller source-only archive.')
  const v = new DataView(buf), bytes = new Uint8Array(buf), n = bytes.length
  const u16 = (i: number) => v.getUint16(i, true), u32 = (i: number) => v.getUint32(i, true)
  let e = n - 22
  for (; e >= Math.max(0, n - 65557); e--) {
    if (u32(e) === 0x06054b50 && e + 22 + u16(e + 20) === n) break
  }
  if (e < Math.max(0, n - 65557)) malformed()
  if (u16(e + 4) || u16(e + 6) || u16(e + 8) !== u16(e + 10)) malformed()
  const count = u16(e + 10), start = u32(e + 16), end = start + u32(e + 12)
  if (count > scanLimits.directoryEntries) bad('ZIP limit: 3,000 entries (including directories).')
  if (end !== e) malformed()
  const seen = new Set<string>(), members: Member[] = []
  let p = start
  for (let i = 0; i < count; i++) {
    if (p + 46 > end || u32(p) !== 0x02014b50) malformed()
    const flags = u16(p + 8), method = u16(p + 10), compressed = u32(p + 20), expanded = u32(p + 24)
    const names = u16(p + 28), header = u32(p + 42), next = p + 46 + names + u16(p + 30) + u16(p + 32)
    if (!names || names > 1024 || next > end || u16(p + 34) || flags & ~0x080e) malformed()
    if (header + 30 > start || u32(header) !== 0x04034b50 || u16(header + 6) !== flags || u16(header + 8) !== method) malformed()
    const localNames = u16(header + 26), dataStart = header + 30 + localNames + u16(header + 28)
    if (localNames !== names || dataStart + compressed > start || expanded === 0xffffffff) malformed()
    const nameBytes = bytes.subarray(p + 46, p + 46 + names)
    if (nameBytes.some((x, j) => x !== bytes[header + 30 + j])) malformed()
    let path: string
    try { path = dec.decode(nameBytes).normalize('NFC') } catch { return bad('ZIP filenames must use UTF-8.') }
    const folder = path.endsWith('/'), parts = (folder ? path.slice(0, -1) : path).split('/')
    if (path.length > 400 || parts.length > 35 || /[\\:]/.test(path) || unsafeChars.test(path) || parts.some(x => !x || x === '.' || x === '..')) bad('The ZIP contains an unsafe or ambiguous file path.')
    const key = parts.join('/').toLowerCase()
    if (seen.has(key)) bad('The ZIP contains duplicate file paths.')
    seen.add(key)
    if (!(flags & 8) && (u32(header + 14) !== u32(p + 16) || u32(header + 18) !== compressed || u32(header + 22) !== expanded)) malformed()
    let entryEnd = dataStart + compressed
    if (flags & 8) {
      // The optional signature is not itself sufficient: the sizes and CRC must agree.
      const alternatives = [entryEnd, entryEnd + 4]
      const descriptor = alternatives.find((pos, j) => pos + 12 <= start
        && (!j || u32(entryEnd) === 0x08074b50)
        && u32(pos) === u32(p + 16) && u32(pos + 4) === compressed && u32(pos + 8) === expanded)
      if (descriptor === undefined) return malformed()
      entryEnd = descriptor + 12
    }
    const attributes = u32(p + 38), type = (attributes >>> 28) & 15
    const directory = folder || !!(attributes & 16) || type === 4
    const regular = !(attributes & 0x400) && (type === 0 || type === 8)
    members.push({path, method, compressed, expanded, crc: u32(p+16), start: dataStart, entryEnd, header, directory, regular})
    p = next
  }
  if (p !== end) malformed()
  const ordered = [...members].sort((a, b) => a.header - b.header)
  for (let i = 0; i + 1 < ordered.length; i++) {
    if (ordered[i].entryEnd > ordered[i+1].header) malformed()
  }
  return members
}

// Validate actual streaming output; a declared uncompressed length is not a trusted allocation budget.
async function readMember(buf: ArrayBuffer, m: Member): Promise<Uint8Array> {
  const bytes = new Uint8Array(buf, m.start, m.compressed)
  if (m.method === 0) {
    if (m.compressed !== m.expanded || checksum(bytes) !== m.crc) malformed()
    return bytes
  }
  if (m.method !== 8) return bad('Only stored or deflated source entries are supported.')
  // Never submit a whole adversarial archive entry to the browser inflater at once.
  // Narrow chunks + backpressure also bound output before the first size check.
  let offset = 0
  const input = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (offset >= bytes.length) return controller.close()
      const next = Math.min(bytes.length, offset + 256)
      controller.enqueue(bytes.subarray(offset, next)); offset = next
    },
  }, { highWaterMark: 0 })
  const reader = input.pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const result = new Uint8Array(m.expanded)
  let written = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (written + value.byteLength > m.expanded) malformed()
      result.set(value, written); written += value.byteLength
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
  if (written !== m.expanded || checksum(result) !== m.crc) malformed()
  return result
}

export async function scanCodeZip(buf: ArrayBuffer, label: string): Promise<ZipScanResult> {
  const members = entries(buf).filter(m => !m.directory)
  const evidence: SourceEvidence[] = [], reasons = new Map<string, number>()
  let filesScanned = 0, bytesRead = 0, chars = 0, truncated = false
  const skip = (reason:string) => reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
  for (const m of members) {
    const parts = m.path.split('/'), name = parts.at(-1)!
    if (!m.regular || parts.some(p => p.startsWith('.') || excludedDirectory.test(p)) || secretName.test(name)
      || !codeExt.test(name) || /\.(?:min|bundle|generated|g|designer)\.[^.]+$/i.test(name)) {
      skip('hidden, generated, dependency, sensitive-name, nonregular or unsupported files'); continue
    }
    if (m.method !== 0 && m.method !== 8) { skip('unsupported compression'); continue }
    if (m.expanded > scanLimits.fileBytes || bytesRead + m.expanded > scanLimits.scannedBytes
      || chars >= scanLimits.characters || evidence.length >= scanLimits.entries) {
      truncated = true; skip('size or evidence budget'); continue
    }
    bytesRead += m.expanded
    const sourceBytes = await readMember(buf, m)
    let source: string
    try { source = dec.decode(sourceBytes) } catch { skip('non-UTF-8 source'); continue }
    if (binaryControl.test(source) || secretValue.test(source) || secretUri.test(source)) { skip('binary or potential credential-bearing source'); continue }
    filesScanned++
    const lines = source.split(/\r\n|\n|\r/); let fromFile = 0
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      if (!line) continue
      if (fromFile >= scanLimits.linesPerFile || evidence.length >= scanLimits.entries || chars >= scanLimits.characters) { truncated = true; break }
      const snippet = line.slice(0, Math.min(scanLimits.snippetLength, scanLimits.characters - chars))
      if (snippet.length < line.length) truncated = true
      if (snippet) { evidence.push({path:m.path, line:i+1, text:snippet}); chars += snippet.length; fromFile++ }
    }
  }
  const limitations = ['Static source text only. No files executed; skipped or unobserved behavior cannot be verified.', 'Sensitive names and common credential patterns are filtered on a best-effort basis. Do not upload secrets.']
  for (const [reason, n] of reasons) limitations.push(n + ' skipped: ' + reason + '.')
  if (truncated) limitations.push('One or more files, lines or excerpts were shortened or omitted by scan limits.')
  const safeLabel = label.split(/[\\/]/).at(-1)?.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,100) || 'Source ZIP'
  return {evidence,summary:{source:'zip',label:safeLabel,filesScanned,filesSkipped:members.length-filesScanned,truncated,limitations}}
}
