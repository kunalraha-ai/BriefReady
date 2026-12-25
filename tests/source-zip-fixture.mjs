// Tiny independent ZIP32 fixture generator for tests, not a production parser.
import {deflateRawSync} from 'node:zlib'
export function crc32(buf) {
  let crc = 0xffffffff
  for (const b of buf) {
    crc ^= b
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
export function zipFixture(items) {
  const bodies = [], directory = []
  let offset = 0
  for (const item of items) {
    const {path, text='', method=8, type=8, flags=0, expanded, checksum}=item
    const name=Buffer.from(path), src=Buffer.from(text)
    const content=method === 8 ? deflateRawSync(src) : src
    const crc=checksum ?? crc32(src), size=expanded ?? src.length
    const local=Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50,0); local.writeUInt16LE(20,4); local.writeUInt16LE(flags,6); local.writeUInt16LE(method,8)
    local.writeUInt32LE(crc,14); local.writeUInt32LE(content.length,18); local.writeUInt32LE(size,22); local.writeUInt16LE(name.length,26)
    const descriptor = Buffer.alloc(flags & 8 ? 16 : 0)
    if (descriptor.length) {
      local.fill(0,14,26)
      descriptor.writeUInt32LE(0x08074b50)
      descriptor.writeUInt32LE(crc,4);descriptor.writeUInt32LE(content.length,8);descriptor.writeUInt32LE(size,12)
    }
    bodies.push(local, name, content, descriptor)
    const cd=Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50,0); cd.writeUInt16LE(0x0314,4); cd.writeUInt16LE(20,6); cd.writeUInt16LE(flags,8); cd.writeUInt16LE(method,10)
    cd.writeUInt32LE(crc,16); cd.writeUInt32LE(content.length,20); cd.writeUInt32LE(size,24); cd.writeUInt16LE(name.length,28)
    cd.writeUInt32LE((type * 0x10000000) >>> 0,38); cd.writeUInt32LE(offset,42)
    directory.push(cd,name)
    offset+=local.length+name.length+content.length+descriptor.length
  }
  const dir=Buffer.concat(directory), end=Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(items.length,8); end.writeUInt16LE(items.length,10)
  end.writeUInt32LE(dir.length,12); end.writeUInt32LE(offset,16)
  return Buffer.concat([...bodies, dir, end])
}
