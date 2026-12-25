import { scanCodeZip, scanLimits } from './codebaseScan'

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const file = event.data
    if (!(file instanceof File) || file.size > scanLimits.archiveBytes) throw new Error('ZIP limit: 12 MiB.')
    const result = await scanCodeZip(await file.arrayBuffer(), file.name)
    self.postMessage({ ok: true, result })
  } catch (e) {
    self.postMessage({ ok: false, message: e instanceof Error ? e.message.slice(0,200) : 'Unable to read that ZIP.' })
  }
}
