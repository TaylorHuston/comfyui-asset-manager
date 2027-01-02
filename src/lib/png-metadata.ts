import fs from 'node:fs'
import { inflateSync } from 'node:zlib'
import { ANIMA_BASIC_BINDINGS } from '../types'
import type { AnimaFormValues, ComfyNode, ComfyPrompt } from '../types'

const PNG_SIGNATURE = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
])

/** Bump whenever extraction logic changes so cached SQLite indexes re-parse automatically. */
export const PNG_METADATA_PARSER_VERSION = 5

const MAX_INFLATED_CHUNK_BYTES = 2 * 1024 * 1024
const MAX_RAW_TEXT_CHUNK_BYTES = 4 * 1024 * 1024
const MAX_GRAPH_STEPS = 200
const MAX_RESOLVED_TEXT_LENGTH = 64 * 1024

const INPUT_PARAMETERS_OUTPUT_KEYS = [
  'seed',
  'steps',
  'cfg',
  'sampler',
  'scheduler',
  'denoise',
] as const

const PLACEHOLDER_VALUE_RE = /not_found|^unknown$|^none$/i

export type ParsedPngMetadata = {
  width: number | null
  height: number | null
  model: string | null
  sampler: string | null
  scheduler: string | null
  steps: number | null
  cfg: number | null
  seed: number | null
  batch: number | null
  positive: string | null
  negative: string | null
  immichTags: string | null
  outputDir: string | null
  fileName: string | null
  isAnimaCompatible: boolean
  incompatibleReason: string | null
  hasPromptMetadata: boolean
}

/** Verify the 8-byte PNG file header signature. */
export function isPngBuffer(buf: Uint8Array): boolean {
  if (buf.length < PNG_SIGNATURE.length) return false
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (buf[i] !== PNG_SIGNATURE[i]) return false
  }
  return true
}

function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  )
}

function indexOfZero(buf: Uint8Array, start: number): number {
  for (let i = start; i < buf.length; i++) {
    if (buf[i] === 0) return i
  }
  return -1
}

type PngChunkState = {
  width: number | null
  height: number | null
  textChunks: Map<string, string>
}

const latin1Decoder = new TextDecoder('latin1')
const utf8Decoder = new TextDecoder('utf-8', { fatal: false })

function decodePngChunk(
  type: string,
  chunk: Uint8Array,
  state: PngChunkState,
): void {
  if (type === 'IHDR' && chunk.length >= 8) {
    state.width = readUint32BE(chunk, 0)
    state.height = readUint32BE(chunk, 4)
  } else if (type === 'tEXt') {
    const sep = indexOfZero(chunk, 0)
    if (sep > 0) {
      const key = latin1Decoder.decode(chunk.subarray(0, sep))
      const value = latin1Decoder.decode(chunk.subarray(sep + 1))
      state.textChunks.set(key, value)
    }
  } else if (type === 'zTXt') {
    const sep = indexOfZero(chunk, 0)
    if (sep > 0 && sep + 2 <= chunk.length) {
      const key = latin1Decoder.decode(chunk.subarray(0, sep))
      try {
        const inflated = inflateSync(chunk.subarray(sep + 2), {
          maxOutputLength: MAX_INFLATED_CHUNK_BYTES,
        })
        state.textChunks.set(key, latin1Decoder.decode(inflated))
      } catch {
        // Ignore corrupt or oversized compressed text chunk without failing the whole file.
      }
    }
  } else if (type === 'iTXt') {
    const keyEnd = indexOfZero(chunk, 0)
    if (keyEnd > 0 && keyEnd + 3 <= chunk.length) {
      const key = latin1Decoder.decode(chunk.subarray(0, keyEnd))
      const compressionFlag = chunk[keyEnd + 1]
      const langEnd = indexOfZero(chunk, keyEnd + 3)
      if (langEnd !== -1) {
        const translatedEnd = indexOfZero(chunk, langEnd + 1)
        if (translatedEnd !== -1) {
          const rawText = chunk.subarray(translatedEnd + 1)
          try {
            const textBytes =
              compressionFlag === 1
                ? inflateSync(rawText, {
                    maxOutputLength: MAX_INFLATED_CHUNK_BYTES,
                  })
                : rawText
            if (textBytes.byteLength <= MAX_INFLATED_CHUNK_BYTES) {
              state.textChunks.set(key, utf8Decoder.decode(textBytes))
            }
          } catch {
            // Ignore corrupt or oversized compressed iTXt chunk.
          }
        }
      }
    }
  }
}

function readPngTextChunks(buf: Uint8Array): PngChunkState {
  const state: PngChunkState = {
    width: null,
    height: null,
    textChunks: new Map<string, string>(),
  }

  if (!isPngBuffer(buf)) {
    return state
  }

  let pos = 8

  while (pos + 12 <= buf.length) {
    const length = readUint32BE(buf, pos)
    const type = latin1Decoder.decode(buf.subarray(pos + 4, pos + 8))
    const dataStart = pos + 8
    const dataEnd = dataStart + length

    if (dataEnd + 4 > buf.length) break
    if (type === 'IEND') break

    if (
      type === 'IHDR' ||
      type === 'tEXt' ||
      type === 'zTXt' ||
      type === 'iTXt'
    ) {
      decodePngChunk(type, buf.subarray(dataStart, dataEnd), state)
    }

    pos = dataEnd + 4
  }

  return state
}

function readExactSync(
  fd: number,
  target: Buffer,
  length: number,
  position: number,
): boolean {
  let totalRead = 0
  while (totalRead < length) {
    const bytesRead = fs.readSync(
      fd,
      target,
      totalRead,
      length - totalRead,
      position + totalRead,
    )
    if (bytesRead <= 0) return false
    totalRead += bytesRead
  }
  return true
}

function readPngTextChunksFromFile(filePath: string): PngChunkState {
  const state: PngChunkState = {
    width: null,
    height: null,
    textChunks: new Map<string, string>(),
  }

  const fd = fs.openSync(filePath, 'r')
  try {
    const fileSize = fs.fstatSync(fd).size
    if (fileSize < PNG_SIGNATURE.length) return state

    const headerBuf = Buffer.allocUnsafe(8)
    if (!readExactSync(fd, headerBuf, 8, 0) || !isPngBuffer(headerBuf)) {
      return state
    }

    let pos = 8
    while (pos + 12 <= fileSize) {
      if (!readExactSync(fd, headerBuf, 8, pos)) break
      const length = readUint32BE(headerBuf, 0)
      const type = headerBuf.toString('latin1', 4, 8)
      const dataStart = pos + 8
      const dataEnd = dataStart + length

      if (dataEnd + 4 > fileSize) break
      if (type === 'IEND') break

      const shouldRead =
        (type === 'IHDR' && length >= 8 && length <= 64) ||
        ((type === 'tEXt' || type === 'zTXt' || type === 'iTXt') &&
          length <= MAX_RAW_TEXT_CHUNK_BYTES)

      if (shouldRead) {
        const chunkBuf = Buffer.allocUnsafe(length)
        if (!readExactSync(fd, chunkBuf, length, dataStart)) break
        decodePngChunk(type, chunkBuf, state)
      }

      pos = dataEnd + 4
    }

    return state
  } finally {
    fs.closeSync(fd)
  }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function asCleanFacet(value: unknown): string | null {
  const s = asNonEmptyString(value)
  if (!s || PLACEHOLDER_VALUE_RE.test(s)) return null
  return s
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

/** Accept only exact JS safe integers so SQLite INTEGER reads never throw ERR_OUT_OF_RANGE. */
function asSafeInt(value: unknown): number | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!/^-?\d+$/.test(trimmed)) return null
    try {
      const big = BigInt(trimmed)
      if (
        big < BigInt(Number.MIN_SAFE_INTEGER) ||
        big > BigInt(Number.MAX_SAFE_INTEGER)
      ) {
        return null
      }
      return Number(big)
    } catch {
      return null
    }
  }
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return value
  }
  return null
}

function clampText(text: string | null): string | null {
  if (text === null) return null
  return text.length > MAX_RESOLVED_TEXT_LENGTH
    ? text.slice(0, MAX_RESOLVED_TEXT_LENGTH)
    : text
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

function isLinkTuple(value: unknown): value is [string, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'number'
  )
}

function isComfyPrompt(value: unknown): value is ComfyPrompt {
  if (!isPlainObject(value)) return false
  const entries = Object.values(value)
  if (entries.length === 0) return false
  return entries.some(
    (node) =>
      isPlainObject(node) &&
      typeof node.class_type === 'string' &&
      isPlainObject(node.inputs),
  )
}

function extractAnimaValues(
  prompt: ComfyPrompt,
): { values: AnimaFormValues } | { reason: string } {
  const result: Partial<AnimaFormValues> = {}
  const missing: string[] = []

  for (const [field, binding] of Object.entries(ANIMA_BASIC_BINDINGS)) {
    const matches = Object.values(prompt).filter(
      (node) => node._meta?.title === binding.title,
    )
    if (matches.length !== 1) {
      missing.push(binding.title)
      continue
    }
    const raw = matches[0].inputs[binding.inputKey]
    if (Array.isArray(raw) || raw === undefined || raw === null) {
      missing.push(binding.title)
      continue
    }
    if (
      field === 'steps' ||
      field === 'seed' ||
      field === 'batch' ||
      field === 'width' ||
      field === 'height'
    ) {
      const num = asSafeInt(raw)
      if (num === null) {
        missing.push(binding.title)
        continue
      }
      result[field] = num
    } else if (field === 'cfg') {
      const num = asNumber(raw)
      if (num === null) {
        missing.push(binding.title)
        continue
      }
      result[field] = num
    } else {
      const str = asString(raw)
      if (str === null) {
        missing.push(binding.title)
        continue
      }
      result[
        field as Exclude<
          keyof AnimaFormValues,
          'steps' | 'cfg' | 'seed' | 'batch' | 'width' | 'height'
        >
      ] = str
    }
  }

  if (missing.length > 0) {
    return {
      reason:
        'Embedded workflow does not match the Anima Prompt Builder bindings.',
    }
  }

  return { values: result as AnimaFormValues }
}

type ParametersFallback = {
  model: string | null
  sampler: string | null
  scheduler: string | null
  steps: number | null
  cfg: number | null
  seed: number | null
  width: number | null
  height: number | null
  positive: string | null
  negative: string | null
}

/** Parse A1111 / Image Saver `tEXt:parameters` chunks as a branch hint and fallback. */
function parseParametersText(raw: string | undefined): ParametersFallback {
  const empty: ParametersFallback = {
    model: null,
    sampler: null,
    scheduler: null,
    steps: null,
    cfg: null,
    seed: null,
    width: null,
    height: null,
    positive: null,
    negative: null,
  }
  if (!raw) return empty

  const normalized = raw.replace(/\r\n/g, '\n').trim()
  if (!normalized) return empty

  // Match the last settings footer line (`Steps: <num>`) so prompt text containing "Steps:" does not mis-split.
  const stepsMatches = Array.from(normalized.matchAll(/(?:^|\n)Steps:\s*\d+/g))
  const lastMatch = stepsMatches.at(-1)
  if (!lastMatch) return empty

  const footerStart = normalized[lastMatch.index] === '\n'
    ? lastMatch.index + 1
    : lastMatch.index
  const settingsLine = normalized.slice(footerStart)
  const promptBlock = normalized.slice(0, lastMatch.index)

  let positive: string | null = null
  let negative: string | null = null
  const negIdx = promptBlock.indexOf('\nNegative prompt:')
  if (negIdx !== -1) {
    positive = promptBlock.slice(0, negIdx).trim()
    negative = promptBlock.slice(negIdx + '\nNegative prompt:'.length).trim()
  } else if (promptBlock.startsWith('Negative prompt:')) {
    negative = promptBlock.slice('Negative prompt:'.length).trim()
  } else if (promptBlock.length > 0) {
    positive = promptBlock.trim()
  }

  const kv = new Map<string, string>()
  for (const part of settingsLine.split(/,\s*(?=[A-Za-z][A-Za-z0-9 _-]*:\s*)/)) {
    const colon = part.indexOf(':')
    if (colon === -1) continue
    const key = part.slice(0, colon).trim().toLowerCase()
    const val = part.slice(colon + 1).trim()
    if (key && val) kv.set(key, val)
  }

  let width: number | null = null
  let height: number | null = null
  const size = kv.get('size')
  if (size) {
    const dims = /^(\d+)x(\d+)$/i.exec(size)
    if (dims) {
      width = Number(dims[1])
      height = Number(dims[2])
    }
  }

  return {
    model: asCleanFacet(kv.get('model')),
    sampler: asCleanFacet(kv.get('sampler')),
    scheduler: asCleanFacet(kv.get('schedule type') ?? kv.get('scheduler')),
    steps: asSafeInt(kv.get('steps')),
    cfg: asNumber(kv.get('cfg scale')),
    seed: asSafeInt(kv.get('seed')),
    width,
    height,
    positive: clampText(positive),
    negative: clampText(negative),
  }
}

type ResolveBudget = { steps: number }

/** Resolve a literal value or wired ComfyUI link tuple `[nodeId, outputSlot]` within a bounded work budget. */
function resolveScalar(
  prompt: ComfyPrompt,
  raw: unknown,
  visited = new Set<string>(),
  budget: ResolveBudget = { steps: 0 },
): string | number | null {
  if (typeof raw === 'string') return clampText(raw)
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (
    !isLinkTuple(raw) ||
    visited.size > 24 ||
    ++budget.steps > MAX_GRAPH_STEPS
  ) {
    return null
  }

  const [nodeId, slotIndex] = raw
  const visitKey = `${nodeId}:${slotIndex}`
  if (visited.has(visitKey)) return null
  const nextVisited = new Set(visited)
  nextVisited.add(visitKey)

  const node = prompt[nodeId]
  if (!isPlainObject(node) || !isPlainObject(node.inputs)) return null

  const { class_type: type, inputs } = node

  if (type === 'Input Parameters (Image Saver)') {
    const key: string | undefined = INPUT_PARAMETERS_OUTPUT_KEYS[slotIndex]
    return key ? resolveScalar(prompt, inputs[key], nextVisited, budget) : null
  }
  if (
    type === 'UNETLoader' ||
    type === 'UNet loader with Name (Image Saver)'
  ) {
    return resolveScalar(prompt, inputs.unet_name, nextVisited, budget)
  }
  if (type === 'CheckpointLoaderSimple') {
    return resolveScalar(prompt, inputs.ckpt_name, nextVisited, budget)
  }
  if (type === 'Sampler Selector (Image Saver)') {
    return resolveScalar(prompt, inputs.sampler_name, nextVisited, budget)
  }
  if (type === 'Scheduler Selector (Image Saver)') {
    return resolveScalar(prompt, inputs.scheduler, nextVisited, budget)
  }
  if (type === 'Width/Height Literal (Image Saver)') {
    return resolveScalar(prompt, inputs.size, nextVisited, budget)
  }
  if (type === 'Int Literal (Image Saver)') {
    return resolveScalar(prompt, inputs.int, nextVisited, budget)
  }
  if (type === 'Cfg Literal (Image Saver)') {
    return resolveScalar(prompt, inputs.cfg, nextVisited, budget)
  }
  if (type === 'String Literal (Image Saver)') {
    return resolveScalar(prompt, inputs.string, nextVisited, budget)
  }
  if (
    type === 'PrimitiveInt' ||
    type === 'PrimitiveFloat' ||
    type === 'PrimitiveString' ||
    type === 'PrimitiveStringMultiline' ||
    type === 'Any to String (Image Saver)'
  ) {
    return resolveScalar(prompt, inputs.value, nextVisited, budget)
  }
  if (type === 'easy stringJoinLines') {
    return resolveScalar(prompt, inputs.string, nextVisited, budget)
  }
  if (type === 'StringConcatenate') {
    const a = resolveScalar(prompt, inputs.string_a, nextVisited, budget)
    const b = resolveScalar(prompt, inputs.string_b, nextVisited, budget)
    const delim = resolveScalar(prompt, inputs.delimiter, nextVisited, budget)
    const aStr = typeof a === 'string' ? a : a !== null ? String(a) : ''
    const bStr = typeof b === 'string' ? b : b !== null ? String(b) : ''
    const dStr = typeof delim === 'string' ? delim : ''
    if (aStr && bStr) return clampText(`${aStr}${dStr}${bStr}`)
    return clampText(aStr || bStr || null)
  }
  if (type === 'CLIPTextEncode') {
    return resolveScalar(prompt, inputs.text, nextVisited, budget)
  }

  // Model pass-through nodes (LoRA loaders, IP-Adapter wrappers, etc.)
  if ('model' in inputs && isLinkTuple(inputs.model)) {
    return resolveScalar(prompt, inputs.model, nextVisited, budget)
  }

  // Generic single-value literal fallback
  for (const key of ['unet_name', 'ckpt_name', 'text', 'string', 'value']) {
    if (key in inputs && !isLinkTuple(inputs[key])) {
      const candidate = resolveScalar(prompt, inputs[key], nextVisited, budget)
      if (candidate !== null) return candidate
    }
  }

  return null
}

/** Collect text prompts behind a conditioning link (supporting CLIPTextEncode and ConditioningCombine/Concat). */
function resolveConditioningText(
  prompt: ComfyPrompt,
  raw: unknown,
  visited = new Set<string>(),
  budget: ResolveBudget = { steps: 0 },
): string | null {
  if (
    !isLinkTuple(raw) ||
    visited.size > 32 ||
    ++budget.steps > MAX_GRAPH_STEPS
  ) {
    return null
  }
  const [nodeId] = raw
  if (visited.has(nodeId)) return null
  const nextVisited = new Set(visited)
  nextVisited.add(nodeId)

  const node = prompt[nodeId]
  if (!isPlainObject(node) || !isPlainObject(node.inputs)) return null

  if (node.class_type === 'CLIPTextEncode') {
    const val = resolveScalar(prompt, node.inputs.text, new Set(), budget)
    return typeof val === 'string' ? clampText(val.trim()) : null
  }

  const parts: string[] = []
  let sawResolved = false
  let totalLen = 0
  for (const key of [
    'conditioning_1',
    'conditioning_2',
    'conditioning_to',
    'conditioning_from',
    'conditioning',
  ]) {
    if (key in node.inputs && isLinkTuple(node.inputs[key])) {
      const sub = resolveConditioningText(
        prompt,
        node.inputs[key],
        nextVisited,
        budget,
      )
      if (sub !== null) {
        sawResolved = true
        if (sub.length > 0 && !parts.includes(sub)) {
          parts.push(sub)
          totalLen += sub.length
          if (totalLen >= MAX_RESOLVED_TEXT_LENGTH) break
        }
      }
    }
  }

  if (parts.length > 0) return clampText(parts.join('\n\n'))
  return sawResolved ? '' : null
}

/** Follow a latent link upstream to an EmptyLatentImage to recover width, height, and batch size. */
function resolveLatentDimensions(
  prompt: ComfyPrompt,
  raw: unknown,
  visited = new Set<string>(),
): { width: number | null; height: number | null; batch: number | null } {
  if (!isLinkTuple(raw) || visited.size > 16) {
    return { width: null, height: null, batch: null }
  }
  const [nodeId] = raw
  if (visited.has(nodeId)) return { width: null, height: null, batch: null }
  const nextVisited = new Set(visited)
  nextVisited.add(nodeId)

  const node = prompt[nodeId]
  if (!isPlainObject(node) || !isPlainObject(node.inputs)) {
    return { width: null, height: null, batch: null }
  }

  if (
    node.class_type === 'EmptyLatentImage' ||
    node.class_type === 'EmptySD3LatentImage'
  ) {
    return {
      width: asSafeInt(resolveScalar(prompt, node.inputs.width)),
      height: asSafeInt(resolveScalar(prompt, node.inputs.height)),
      batch: asSafeInt(resolveScalar(prompt, node.inputs.batch_size)),
    }
  }

  if ('latent_image' in node.inputs && isLinkTuple(node.inputs.latent_image)) {
    return resolveLatentDimensions(prompt, node.inputs.latent_image, nextVisited)
  }
  if ('samples' in node.inputs && isLinkTuple(node.inputs.samples)) {
    return resolveLatentDimensions(prompt, node.inputs.samples, nextVisited)
  }

  return { width: null, height: null, batch: null }
}

/** Normalize ComfyUI & A1111/Civitai sampler names (e.g. `dpmpp_2m_sde_gpu` ↔ `DPM++ 2M SDE`, `euler_ancestral` ↔ `Euler a`). */
function normalizeSamplerName(name: string): string {
  return name
    .toLowerCase()
    .replace(/dpm\+\+/g, 'dpmpp')
    .replace(/_ancestral\b/g, 'a')
    .replace(/\s+a\b/g, 'a')
    .replace(/_gpu\b/g, '')
    .replace(/[^a-z0-9]/g, '')
}

/**
 * Extract canonical generation parameters from any ComfyUI API prompt graph
 * (including Image Saver selector/literal graphs and standard ComfyUI nodes).
 */
function extractComfyGraphValues(
  prompt: ComfyPrompt,
  paramsFallback: ParametersFallback,
) {
  const nodes = Object.values(prompt).filter(
    (n): n is ComfyNode => isPlainObject(n) && isPlainObject(n.inputs),
  )

  const samplerNodes = nodes.filter(
    (n) => n.class_type === 'KSampler' || n.class_type === 'KSamplerAdvanced',
  )

  // Pick the most relevant KSampler when a workflow contains multiple samplers.
  let chosenSampler: ComfyNode | null = null
  if (samplerNodes.length === 1) {
    chosenSampler = samplerNodes[0]
  } else if (samplerNodes.length > 1) {
    const hasHints = Boolean(
      paramsFallback.sampler ||
        paramsFallback.scheduler ||
        paramsFallback.steps !== null ||
        paramsFallback.cfg !== null ||
        paramsFallback.seed !== null ||
        paramsFallback.model,
    )
    if (hasHints) {
      const targetSampler = paramsFallback.sampler
        ? normalizeSamplerName(paramsFallback.sampler)
        : null
      const targetScheduler = paramsFallback.scheduler
        ? paramsFallback.scheduler.toLowerCase()
        : null
      const targetModel = paramsFallback.model
        ? paramsFallback.model.toLowerCase().replace(/\.safetensors$/i, '')
        : null

      let bestScore = 0
      let bestNode: ComfyNode | null = null
      let tied = false

      for (const n of samplerNodes) {
        let score = 0
        let mismatch = false

        if (targetSampler) {
          const s = asCleanFacet(resolveScalar(prompt, n.inputs.sampler_name))
          if (s !== null) {
            if (normalizeSamplerName(s) === targetSampler) score += 2
            else mismatch = true
          }
        }
        if (targetScheduler) {
          const sch = asCleanFacet(resolveScalar(prompt, n.inputs.scheduler))
          if (sch !== null) {
            if (sch.toLowerCase() === targetScheduler) score += 2
            else mismatch = true
          }
        }
        if (paramsFallback.steps !== null) {
          const st = asSafeInt(resolveScalar(prompt, n.inputs.steps))
          if (st !== null) {
            if (st === paramsFallback.steps) score += 2
            else mismatch = true
          }
        }
        if (paramsFallback.cfg !== null) {
          const c = asNumber(resolveScalar(prompt, n.inputs.cfg))
          if (c !== null) {
            if (Math.abs(c - paramsFallback.cfg) < 0.01) score += 1
            else mismatch = true
          }
        }
        if (paramsFallback.seed !== null) {
          const sd = asSafeInt(
            resolveScalar(prompt, n.inputs.seed ?? n.inputs.noise_seed),
          )
          if (sd !== null) {
            if (sd === paramsFallback.seed) score += 3
            else mismatch = true
          }
        }
        if (targetModel) {
          const m = asCleanFacet(resolveScalar(prompt, n.inputs.model))
          if (m !== null) {
            const normM = m.toLowerCase().replace(/\.safetensors$/i, '')
            if (normM === targetModel || normM.endsWith(`/${targetModel}`)) {
              score += 3
            } else {
              mismatch = true
            }
          }
        }

        if (mismatch || score === 0) continue
        if (score > bestScore) {
          bestScore = score
          bestNode = n
          tied = false
        } else if (score === bestScore) {
          tied = true
        }
      }

      if (bestNode && !tied) {
        chosenSampler = bestNode
      }
    }
    if (!chosenSampler) {
      // Prefer a sampler fed directly by an EmptyLatentImage (stage 1 / primary pass).
      chosenSampler =
        samplerNodes.find((n) => {
          if (!isLinkTuple(n.inputs.latent_image)) return false
          const src = prompt[n.inputs.latent_image[0]] as ComfyNode | undefined
          return (
            src?.class_type === 'EmptyLatentImage' ||
            src?.class_type === 'EmptySD3LatentImage'
          )
        }) ?? samplerNodes[0]
    }
  }

  const modelFromSampler = chosenSampler
    ? asCleanFacet(resolveScalar(prompt, chosenSampler.inputs.model))
    : null

  const loaderModels = nodes
    .filter(
      (n) =>
        n.class_type === 'UNETLoader' ||
        n.class_type === 'UNet loader with Name (Image Saver)' ||
        n.class_type === 'CheckpointLoaderSimple',
    )
    .map((n) =>
      asCleanFacet(
        resolveScalar(prompt, n.inputs.unet_name ?? n.inputs.ckpt_name),
      ),
    )
    .filter((v): v is string => v !== null)

  const uniqueLoaderModels = Array.from(new Set(loaderModels))
  const model =
    modelFromSampler ??
    (uniqueLoaderModels.length === 1 ? uniqueLoaderModels[0] : null) ??
    paramsFallback.model

  const sampler =
    (chosenSampler
      ? asCleanFacet(resolveScalar(prompt, chosenSampler.inputs.sampler_name))
      : null) ?? paramsFallback.sampler

  const scheduler =
    (chosenSampler
      ? asCleanFacet(resolveScalar(prompt, chosenSampler.inputs.scheduler))
      : null) ?? paramsFallback.scheduler

  const steps =
    (chosenSampler
      ? asSafeInt(resolveScalar(prompt, chosenSampler.inputs.steps))
      : null) ?? paramsFallback.steps

  const cfg =
    (chosenSampler
      ? asNumber(resolveScalar(prompt, chosenSampler.inputs.cfg))
      : null) ?? paramsFallback.cfg

  const seed =
    (chosenSampler
      ? asSafeInt(
          resolveScalar(
            prompt,
            chosenSampler.inputs.seed ?? chosenSampler.inputs.noise_seed,
          ),
        )
      : null) ?? paramsFallback.seed

  const positive =
    (chosenSampler
      ? resolveConditioningText(prompt, chosenSampler.inputs.positive)
      : null) ?? paramsFallback.positive

  const negative =
    (chosenSampler
      ? resolveConditioningText(prompt, chosenSampler.inputs.negative)
      : null) ?? paramsFallback.negative

  const latent = chosenSampler
    ? resolveLatentDimensions(prompt, chosenSampler.inputs.latent_image)
    : { width: null, height: null, batch: null }

  return {
    model,
    sampler,
    scheduler,
    steps,
    cfg,
    seed,
    batch: latent.batch,
    width: latent.width ?? paramsFallback.width,
    height: latent.height ?? paramsFallback.height,
    positive,
    negative,
  }
}

function parsePngMetadataFromChunks({
  width,
  height,
  textChunks,
}: PngChunkState): ParsedPngMetadata {
  const empty: ParsedPngMetadata = {
    width: null,
    height: null,
    model: null,
    sampler: null,
    scheduler: null,
    steps: null,
    cfg: null,
    seed: null,
    batch: null,
    positive: null,
    negative: null,
    immichTags: null,
    outputDir: null,
    fileName: null,
    isAnimaCompatible: false,
    incompatibleReason: 'No ComfyUI workflow metadata embedded in this PNG.',
    hasPromptMetadata: false,
  }

  try {
    const rawPrompt = textChunks.get('prompt')
    const paramsFallback = parseParametersText(textChunks.get('parameters'))

    if (!rawPrompt) {
      const hasParams = Boolean(
        paramsFallback.model ||
          paramsFallback.sampler ||
          paramsFallback.scheduler ||
          paramsFallback.steps !== null ||
          paramsFallback.positive ||
          paramsFallback.negative,
      )
      if (hasParams) {
        return {
          ...empty,
          width: paramsFallback.width ?? width,
          height: paramsFallback.height ?? height,
          model: paramsFallback.model,
          sampler: paramsFallback.sampler,
          scheduler: paramsFallback.scheduler,
          steps: paramsFallback.steps,
          cfg: paramsFallback.cfg,
          seed: paramsFallback.seed,
          positive: paramsFallback.positive,
          negative: paramsFallback.negative,
          isAnimaCompatible: true,
          incompatibleReason: null,
          hasPromptMetadata: true,
        }
      }
      return { ...empty, width, height }
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(rawPrompt)
    } catch {
      return {
        ...empty,
        width,
        height,
        incompatibleReason:
          'Embedded ComfyUI workflow metadata could not be parsed.',
      }
    }

    if (!isComfyPrompt(parsed)) {
      return {
        ...empty,
        width,
        height,
        incompatibleReason:
          'Embedded prompt metadata is not a valid ComfyUI API graph.',
      }
    }

    const anima = extractAnimaValues(parsed)
    if ('values' in anima) {
      return {
        width: anima.values.width,
        height: anima.values.height,
        model: anima.values.model,
        sampler: anima.values.sampler,
        scheduler: anima.values.scheduler,
        steps: anima.values.steps,
        cfg: anima.values.cfg,
        seed: anima.values.seed,
        batch: anima.values.batch,
        positive: anima.values.positive,
        negative: anima.values.negative,
        immichTags: anima.values.immichTags,
        outputDir: anima.values.outputDir,
        fileName: anima.values.fileName,
        isAnimaCompatible: true,
        incompatibleReason: null,
        hasPromptMetadata: true,
      }
    }

    const graph = extractComfyGraphValues(parsed, paramsFallback)
    const hasLoadableFields = Boolean(
      graph.model ||
        graph.sampler ||
        graph.scheduler ||
        graph.steps !== null ||
        graph.positive ||
        graph.negative,
    )

    return {
      ...empty,
      width: graph.width ?? width,
      height: graph.height ?? height,
      model: graph.model,
      sampler: graph.sampler,
      scheduler: graph.scheduler,
      steps: graph.steps,
      cfg: graph.cfg,
      seed: graph.seed,
      batch: graph.batch,
      positive: graph.positive,
      negative: graph.negative,
      isAnimaCompatible: hasLoadableFields,
      incompatibleReason: hasLoadableFields
        ? null
        : 'Embedded workflow did not contain recognizable generation parameters.',
      hasPromptMetadata: true,
    }
  } catch {
    return {
      ...empty,
      incompatibleReason: 'Image metadata could not be read.',
    }
  }
}

/** Parse PNG dimensions and ComfyUI generation metadata without throwing on malformed files. */
export function parsePngMetadata(buf: Uint8Array): ParsedPngMetadata {
  return parsePngMetadataFromChunks(readPngTextChunks(buf))
}

/**
 * Parse PNG dimensions and ComfyUI generation metadata directly from disk by
 * reading only chunk headers and metadata chunks (seeking past IDAT pixel data).
 * Rethrows filesystem open/stat errors so callers can retry transient I/O failures.
 */
export function parsePngMetadataFromFile(filePath: string): ParsedPngMetadata {
  return parsePngMetadataFromChunks(readPngTextChunksFromFile(filePath))
}
