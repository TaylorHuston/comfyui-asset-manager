import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  isPngBuffer,
  parsePngMetadataFromFile,
  PNG_METADATA_PARSER_VERSION,
} from '../lib/png-metadata'
import type { ParsedPngMetadata } from '../lib/png-metadata'
import type {
  GalleryAsset,
  GalleryFacets,
  GalleryListResult,
  GalleryQuery,
} from '../types'

const DEFAULT_LIMIT = 60
const MAX_LIMIT = 200
const ASSET_ID_PATTERN = /^[a-f0-9]{24}$/

type AssetRow = {
  id: string
  filename: string
  subfolder: string
  rel_path: string
  mtime_ms: number
  size: number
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
  immich_tags: string | null
  output_dir: string | null
  file_name: string | null
  is_anima_compatible: number
  incompatible_reason: string | null
  has_prompt_metadata: number
}

let cachedDb: DatabaseSync | null = null
let cachedDbPath: string | null = null
let lastScannedKey: string | null = null

function getOutputDir(): string | null {
  const dir = process.env.COMFYUI_OUTPUT_DIR?.trim()
  return dir ? dir : null
}

function getDbPath(): string {
  const configured = process.env.COMFYUI_GALLERY_DB_PATH?.trim()
  if (configured) return configured
  return path.join(process.cwd(), '.data', 'gallery-index.sqlite')
}

function getDb(): DatabaseSync {
  const dbPath = getDbPath()
  if (cachedDb && cachedDbPath === dbPath) {
    return cachedDb
  }
  if (cachedDb) {
    try {
      cachedDb.close()
    } catch {
      // Ignore close errors when swapping test databases.
    }
    cachedDb = null
    cachedDbPath = null
    lastScannedKey = null
  }

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  }

  const db = new DatabaseSync(dbPath)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      rel_path TEXT UNIQUE NOT NULL,
      filename TEXT NOT NULL,
      subfolder TEXT NOT NULL,
      mtime_ms INTEGER NOT NULL,
      size INTEGER NOT NULL,
      width INTEGER,
      height INTEGER,
      model TEXT,
      sampler TEXT,
      scheduler TEXT,
      steps INTEGER,
      cfg REAL,
      seed INTEGER,
      batch INTEGER,
      positive TEXT,
      negative TEXT,
      immich_tags TEXT,
      output_dir TEXT,
      file_name TEXT,
      is_anima_compatible INTEGER NOT NULL DEFAULT 0,
      incompatible_reason TEXT,
      has_prompt_metadata INTEGER NOT NULL DEFAULT 0,
      indexed_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS gallery_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_assets_mtime ON assets (mtime_ms DESC);
    CREATE INDEX IF NOT EXISTS idx_assets_model ON assets (model);
    CREATE INDEX IF NOT EXISTS idx_assets_sampler ON assets (sampler);
    CREATE INDEX IF NOT EXISTS idx_assets_scheduler ON assets (scheduler);
  `)

  const versionRow = db
    .prepare(`SELECT value FROM gallery_meta WHERE key = 'parser_version'`)
    .get() as { value: string } | undefined
  if (versionRow?.value !== String(PNG_METADATA_PARSER_VERSION)) {
    db.exec(`DELETE FROM assets`)
    db.prepare(
      `INSERT INTO gallery_meta (key, value) VALUES ('parser_version', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(String(PNG_METADATA_PARSER_VERSION))
  }

  cachedDb = db
  cachedDbPath = dbPath
  return db
}

function makeAssetId(relPath: string): string {
  return createHash('sha256').update(relPath).digest('hex').slice(0, 24)
}

function isWithinRoot(rootReal: string, candidateReal: string): boolean {
  if (candidateReal === rootReal) return true
  const prefix = rootReal.endsWith(path.sep) ? rootReal : `${rootReal}${path.sep}`
  return candidateReal.startsWith(prefix)
}

type DiscoveredFile = {
  relPath: string
  filename: string
  subfolder: string
  fullPath: string
  mtimeMs: number
  size: number
}

function collectPngFiles(rootReal: string): DiscoveredFile[] {
  const discovered: DiscoveredFile[] = []
  const visitedDirs = new Set<string>([rootReal])

  function walk(dirPath: string, relDir: string) {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true })
    } catch (err) {
      if (dirPath === rootReal) {
        throw err
      }
      return
    }

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const fullPath = path.join(dirPath, entry.name)
      let realPath: string
      let stat: fs.Stats
      try {
        realPath = fs.realpathSync(fullPath)
        if (!isWithinRoot(rootReal, realPath)) continue
        stat = fs.statSync(realPath)
      } catch {
        continue
      }

      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name
      if (stat.isDirectory()) {
        if (visitedDirs.has(realPath)) continue
        visitedDirs.add(realPath)
        walk(realPath, relPath)
      } else if (
        stat.isFile() &&
        entry.name.toLowerCase().endsWith('.png')
      ) {
        discovered.push({
          relPath,
          filename: entry.name,
          subfolder: relDir,
          fullPath: realPath,
          mtimeMs: Math.trunc(stat.mtimeMs),
          size: stat.size,
        })
      }
    }
  }

  walk(rootReal, '')
  return discovered
}

function rowToAsset(row: AssetRow): GalleryAsset {
  return {
    id: row.id,
    filename: row.filename,
    subfolder: row.subfolder,
    relPath: row.rel_path,
    mtimeMs: row.mtime_ms,
    size: row.size,
    width: row.width,
    height: row.height,
    model: row.model,
    sampler: row.sampler,
    scheduler: row.scheduler,
    steps: row.steps,
    cfg: row.cfg,
    seed: row.seed,
    batch: row.batch,
    positive: row.positive,
    negative: row.negative,
    immichTags: row.immich_tags,
    outputDir: row.output_dir,
    fileName: row.file_name,
    isAnimaCompatible: Boolean(row.is_anima_compatible),
    incompatibleReason: row.incompatible_reason,
    hasPromptMetadata: Boolean(row.has_prompt_metadata),
  }
}

/** Read-only incremental scan of COMFYUI_OUTPUT_DIR into the local SQLite index. */
export function scanGalleryDirectory(): {
  configured: boolean
  error?: string
} {
  const outputDir = getOutputDir()
  if (!outputDir) {
    return { configured: false }
  }

  let rootReal: string
  try {
    rootReal = fs.realpathSync(outputDir)
    const stat = fs.statSync(rootReal)
    if (!stat.isDirectory()) {
      return {
        configured: true,
        error: 'Configured COMFYUI_OUTPUT_DIR is not a directory.',
      }
    }
  } catch {
    return {
      configured: true,
      error: 'Configured COMFYUI_OUTPUT_DIR could not be accessed.',
    }
  }

  const db = getDb()
  let files: DiscoveredFile[]
  try {
    files = collectPngFiles(rootReal)
  } catch {
    return {
      configured: true,
      error: 'Configured COMFYUI_OUTPUT_DIR could not be read.',
    }
  }

  const rootMetaRow = db
    .prepare(`SELECT value FROM gallery_meta WHERE key = 'output_root'`)
    .get() as { value: string } | undefined
  const rootChanged = rootMetaRow?.value !== rootReal

  const existingRows = rootChanged
    ? []
    : (db
        .prepare('SELECT rel_path, mtime_ms, size FROM assets')
        .all() as { rel_path: string; mtime_ms: number; size: number }[])
  const existingByPath = new Map(
    existingRows.map((row) => [row.rel_path, row]),
  )
  const seenPaths = new Set<string>()
  const now = Date.now()

  const upsertStmt = db.prepare(`
    INSERT INTO assets (
      id, rel_path, filename, subfolder, mtime_ms, size,
      width, height, model, sampler, scheduler, steps, cfg, seed, batch,
      positive, negative, immich_tags, output_dir, file_name,
      is_anima_compatible, incompatible_reason, has_prompt_metadata, indexed_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?
    )
    ON CONFLICT(rel_path) DO UPDATE SET
      filename = excluded.filename,
      subfolder = excluded.subfolder,
      mtime_ms = excluded.mtime_ms,
      size = excluded.size,
      width = excluded.width,
      height = excluded.height,
      model = excluded.model,
      sampler = excluded.sampler,
      scheduler = excluded.scheduler,
      steps = excluded.steps,
      cfg = excluded.cfg,
      seed = excluded.seed,
      batch = excluded.batch,
      positive = excluded.positive,
      negative = excluded.negative,
      immich_tags = excluded.immich_tags,
      output_dir = excluded.output_dir,
      file_name = excluded.file_name,
      is_anima_compatible = excluded.is_anima_compatible,
      incompatible_reason = excluded.incompatible_reason,
      has_prompt_metadata = excluded.has_prompt_metadata,
      indexed_at = excluded.indexed_at
  `)
  const deleteStmt = db.prepare('DELETE FROM assets WHERE rel_path = ?')

  const startedAt = Date.now()
  let parsedCount = 0

  db.exec('BEGIN')
  try {
    if (rootChanged) {
      db.exec('DELETE FROM assets')
      db.prepare(
        `INSERT INTO gallery_meta (key, value) VALUES ('output_root', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      ).run(rootReal)
    }

    for (const file of files) {
      seenPaths.add(file.relPath)
      const prev = existingByPath.get(file.relPath)
      if (prev && prev.mtime_ms === file.mtimeMs && prev.size === file.size) {
        continue
      }

      let meta: ParsedPngMetadata
      try {
        meta = parsePngMetadataFromFile(file.fullPath)
      } catch {
        // Leave existing row untouched and retry on the next refresh if a read fails transiently.
        continue
      }
      parsedCount += 1

      upsertStmt.run(
        makeAssetId(file.relPath),
        file.relPath,
        file.filename,
        file.subfolder,
        file.mtimeMs,
        file.size,
        safeSqliteInt(meta.width),
        safeSqliteInt(meta.height),
        meta.model,
        meta.sampler,
        meta.scheduler,
        safeSqliteInt(meta.steps),
        meta.cfg,
        safeSqliteInt(meta.seed),
        safeSqliteInt(meta.batch),
        meta.positive,
        meta.negative,
        meta.immichTags,
        meta.outputDir,
        meta.fileName,
        meta.isAnimaCompatible ? 1 : 0,
        meta.incompatibleReason,
        meta.hasPromptMetadata ? 1 : 0,
        now,
      )
    }

    for (const existingPath of existingByPath.keys()) {
      if (!seenPaths.has(existingPath)) {
        deleteStmt.run(existingPath)
      }
    }

    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  if (parsedCount > 0) {
    console.info(
      `[gallery] Indexed ${parsedCount}/${files.length} PNGs in ${Date.now() - startedAt}ms`,
    )
  }

  lastScannedKey = `${getDbPath()}::${rootReal}`
  return { configured: true }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function loadFacets(db: DatabaseSync): GalleryFacets {
  const models = (
    db
      .prepare(
        "SELECT DISTINCT model AS val FROM assets WHERE model IS NOT NULL AND model != '' ORDER BY model ASC",
      )
      .all() as { val: string }[]
  ).map((r) => r.val)

  const samplers = (
    db
      .prepare(
        "SELECT DISTINCT sampler AS val FROM assets WHERE sampler IS NOT NULL AND sampler != '' ORDER BY sampler ASC",
      )
      .all() as { val: string }[]
  ).map((r) => r.val)

  const schedulers = (
    db
      .prepare(
        "SELECT DISTINCT scheduler AS val FROM assets WHERE scheduler IS NOT NULL AND scheduler != '' ORDER BY scheduler ASC",
      )
      .all() as { val: string }[]
  ).map((r) => r.val)

  return { models, samplers, schedulers }
}

/** Query the indexed gallery with multi-facet filters, text search, sort, and pagination. */
export function queryGallery(
  query: GalleryQuery = {},
  options: { rescan?: boolean } = {},
): GalleryListResult {
  const emptyFacets: GalleryFacets = {
    models: [],
    samplers: [],
    schedulers: [],
  }
  const outputDir = getOutputDir()
  if (!outputDir) {
    return {
      configured: false,
      totalCount: 0,
      filteredCount: 0,
      items: [],
      facets: emptyFacets,
    }
  }

  let rootReal: string
  try {
    rootReal = fs.realpathSync(outputDir)
  } catch {
    return {
      configured: true,
      totalCount: 0,
      filteredCount: 0,
      items: [],
      facets: emptyFacets,
      error: 'Configured COMFYUI_OUTPUT_DIR could not be accessed.',
    }
  }

  const scanKey = `${getDbPath()}::${rootReal}`
  if (options.rescan || lastScannedKey !== scanKey) {
    const scanResult = scanGalleryDirectory()
    if (scanResult.error) {
      return {
        configured: scanResult.configured,
        totalCount: 0,
        filteredCount: 0,
        items: [],
        facets: emptyFacets,
        error: scanResult.error,
      }
    }
  }

  const db = getDb()
  const totalCount = (
    db.prepare('SELECT COUNT(*) AS count FROM assets').get() as {
      count: number
    }
  ).count

  const clauses: string[] = []
  const params: (string | number)[] = []

  const search = query.search?.trim()
  if (search) {
    const pattern = `%${escapeLike(search.toLowerCase())}%`
    clauses.push(
      "(LOWER(COALESCE(positive, '')) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(negative, '')) LIKE ? ESCAPE '\\' OR LOWER(rel_path) LIKE ? ESCAPE '\\')",
    )
    params.push(pattern, pattern, pattern)
  }

  const models = (query.models ?? []).filter(Boolean)
  if (models.length > 0) {
    clauses.push(`model IN (${models.map(() => '?').join(', ')})`)
    params.push(...models)
  }

  const samplers = (query.samplers ?? []).filter(Boolean)
  if (samplers.length > 0) {
    clauses.push(`sampler IN (${samplers.map(() => '?').join(', ')})`)
    params.push(...samplers)
  }

  const schedulers = (query.schedulers ?? []).filter(Boolean)
  if (schedulers.length > 0) {
    clauses.push(`scheduler IN (${schedulers.map(() => '?').join(', ')})`)
    params.push(...schedulers)
  }

  if (
    typeof query.createdFromMs === 'number' &&
    Number.isFinite(query.createdFromMs)
  ) {
    clauses.push('mtime_ms >= ?')
    params.push(Math.trunc(query.createdFromMs))
  }

  if (
    typeof query.createdToMs === 'number' &&
    Number.isFinite(query.createdToMs)
  ) {
    clauses.push('mtime_ms <= ?')
    params.push(Math.trunc(query.createdToMs))
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''
  const orderSql =
    query.sort === 'oldest'
      ? 'ORDER BY mtime_ms ASC, rel_path ASC'
      : 'ORDER BY mtime_ms DESC, rel_path ASC'
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, Math.trunc(query.limit ?? DEFAULT_LIMIT)),
  )
  const offset = Math.max(0, Math.trunc(query.offset ?? 0))

  const filteredCount = (
    db
      .prepare(`SELECT COUNT(*) AS count FROM assets ${whereSql}`)
      .get(...params) as { count: number }
  ).count

  const rows = db
    .prepare(
      `SELECT * FROM assets ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as AssetRow[]

  return {
    configured: true,
    totalCount,
    filteredCount,
    items: rows.map(rowToAsset),
    facets: loadFacets(db),
  }
}

/** Ensure integer columns only store exact JS safe integers so node:sqlite never throws ERR_OUT_OF_RANGE. */
function safeSqliteInt(value: number | null): number | null {
  if (value === null || !Number.isSafeInteger(value)) return null
  return value
}

export type VerifiedAssetRead =
  | { status: 'not-found' }
  | { status: 'not-modified'; etag: string }
  | { status: 'ok'; bytes: Uint8Array; etag: string; filename: string }

/**
 * Resolve an opaque gallery asset ID strictly within COMFYUI_OUTPUT_DIR,
 * verify the PNG header, and read bytes from the same open file descriptor
 * (eliminating path-reopen TOCTOU and concurrent ENOENT 500s).
 */
export function readVerifiedAssetFile(
  id: string,
  ifNoneMatch?: string | null,
): VerifiedAssetRead {
  if (!ASSET_ID_PATTERN.test(id)) return { status: 'not-found' }
  const outputDir = getOutputDir()
  if (!outputDir) return { status: 'not-found' }

  let rootReal: string
  try {
    rootReal = fs.realpathSync(outputDir)
  } catch {
    return { status: 'not-found' }
  }

  let row: { rel_path: string; filename: string } | undefined
  try {
    const db = getDb()
    row = db
      .prepare('SELECT rel_path, filename FROM assets WHERE id = ?')
      .get(id) as { rel_path: string; filename: string } | undefined
  } catch {
    return { status: 'not-found' }
  }
  if (!row) return { status: 'not-found' }

  let fd: number | null = null
  try {
    const candidatePath = path.resolve(rootReal, row.rel_path)
    const targetReal = fs.realpathSync(candidatePath)
    if (!isWithinRoot(rootReal, targetReal)) return { status: 'not-found' }

    fd = fs.openSync(targetReal, 'r')
    const stat = fs.fstatSync(fd)
    if (!stat.isFile()) return { status: 'not-found' }

    const header = new Uint8Array(8)
    const bytesRead = fs.readSync(fd, header, 0, 8, 0)
    if (bytesRead < 8 || !isPngBuffer(header)) return { status: 'not-found' }

    const etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`
    if (ifNoneMatch && ifNoneMatch === etag) {
      return { status: 'not-modified', etag }
    }

    const bytes = Buffer.allocUnsafe(stat.size)
    let offset = 0
    while (offset < stat.size) {
      const read = fs.readSync(fd, bytes, offset, stat.size - offset, offset)
      if (read === 0) break
      offset += read
    }
    const finalBytes = offset === stat.size ? bytes : bytes.subarray(0, offset)
    if (finalBytes.byteLength < 8 || !isPngBuffer(finalBytes)) {
      return { status: 'not-found' }
    }

    return { status: 'ok', bytes: finalBytes, etag, filename: row.filename }
  } catch {
    return { status: 'not-found' }
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {
        // Ignore close error on already-failed handle.
      }
    }
  }
}
