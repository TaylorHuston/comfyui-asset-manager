import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import template from '../fixtures/anima-template.json' with { type: 'json' }

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

/** Build a valid minimal RGB PNG buffer with optional tEXt chunks. */
export function buildSyntheticPng({ width = 4, height = 4, textChunks = {} } = {}) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB color type
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const rowLen = 1 + width * 3
  const raw = Buffer.alloc(rowLen * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLen
    raw[rowStart] = 0
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3
      raw[px] = 48
      raw[px + 1] = 112
      raw[px + 2] = 216
    }
  }
  const idat = zlib.deflateSync(raw)

  const chunks = [PNG_SIGNATURE, makeChunk('IHDR', ihdr)]
  for (const [key, value] of Object.entries(textChunks)) {
    const textData = Buffer.concat([
      Buffer.from(key, 'latin1'),
      Buffer.from([0]),
      Buffer.from(value, 'latin1'),
    ])
    chunks.push(makeChunk('tEXt', textData))
  }
  chunks.push(makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(chunks)
}

/** Clone the synthetic Anima template and patch any supplied field overrides. */
export function buildAnimaPrompt(overrides = {}) {
  const graph = structuredClone(template)
  const fieldToNode = {
    model: ['1', 'unet_name'],
    sampler: ['2', 'sampler_name'],
    scheduler: ['3', 'scheduler'],
    steps: ['4', 'int'],
    cfg: ['5', 'cfg'],
    seed: ['6', 'value'],
    batch: ['7', 'value'],
    width: ['8', 'size'],
    height: ['9', 'size'],
    positive: ['10', 'string_b'],
    negative: ['11', 'string_b'],
    immichTags: ['12', 'string'],
    outputDir: ['13', 'string'],
    fileName: ['14', 'string'],
  }
  for (const [field, val] of Object.entries(overrides)) {
    if (val === undefined || !fieldToNode[field]) continue
    const [nodeId, inputKey] = fieldToNode[field]
    graph[nodeId].inputs[inputKey] = val
  }
  return graph
}

/** Write a synthetic PNG file into outputDir with deterministic mtime. */
export function writeFixturePng(
  outputDir,
  relPath,
  { prompt, rawBuffer, mtimeSeconds, width, height } = {},
) {
  const fullPath = path.join(outputDir, relPath)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  const buffer =
    rawBuffer ??
    buildSyntheticPng({
      width,
      height,
      textChunks: prompt ? { prompt: JSON.stringify(prompt) } : {},
    })
  fs.writeFileSync(fullPath, buffer)
  if (mtimeSeconds !== undefined) {
    fs.utimesSync(fullPath, mtimeSeconds, mtimeSeconds)
  }
  return fullPath
}
