// Client data loading — eager search index, lazy catalog + record shards.

import { SearchEngine, buildEngineInputs } from './engine/search'
import type {
  SearchIndexFile, CatalogFile, CatalogRecord, FacetsFile, GearRecord, Kind,
} from './types'

const BASE = import.meta.env.BASE_URL + 'data/'

// Injected by vite (see vite.config.ts). Appended to every data request so a
// deploy is visible immediately instead of up to ten minutes later.
declare const __BUILD_STAMP__: string
const CACHE_BUST = `?v=${__BUILD_STAMP__}`

let engine: SearchEngine | null = null
let facets: FacetsFile | null = null
let catalog: CatalogRecord[] | null = null
let catalogPromise: Promise<CatalogRecord[]> | null = null
const shardCache = new Map<string, Record<string, GearRecord & { kind: Kind }>>()

export function getEngine(): SearchEngine | null {
  return engine
}

export function getFacets(): FacetsFile | null {
  return facets
}

/** Eager boot payload: facets (tiny) first for the landing page, then the
 *  search index. onProgress gets 0..1 while the index streams in. */
export async function boot(onProgress: (frac: number | null) => void): Promise<void> {
  const facetsPromise = fetchJson<FacetsFile>('facets.json').then((f) => {
    facets = f
  })
  const index = await fetchJsonWithProgress<SearchIndexFile>('index.json', onProgress)
  const catalogFile = await fetchJsonWithProgress<CatalogFile>('catalog.json', null)
  catalog = parseCatalog(catalogFile)
  const inputs = buildEngineInputs(index.entries, catalogFile.records)
  engine = new SearchEngine(inputs.entries, inputs.meta)
  await facetsPromise
}

export async function loadCatalog(): Promise<CatalogRecord[]> {
  if (catalog) return catalog
  if (!catalogPromise) {
    catalogPromise = fetchJson<CatalogFile>('catalog.json').then((f) => {
      catalog = parseCatalog(f)
      return catalog
    })
  }
  return catalogPromise
}

export function getCatalogSync(): CatalogRecord[] | null {
  return catalog
}

export async function loadRecord(id: string): Promise<(GearRecord & { kind: Kind }) | null> {
  const key = id.slice(0, 2)
  if (!shardCache.has(key)) {
    try {
      shardCache.set(key, await fetchJson(`shards/${key}.json`))
    } catch {
      return null
    }
  }
  return shardCache.get(key)![id] ?? null
}

/**
 * The frame SHAPE buckets, derived from the recorded frame_size rather than
 * shipped alongside it — one fact, one place, no drift.
 *
 * Shape is what a flat frame_size facet structurally cannot answer: "find me
 * squares" spans 37 distinct strings across three units (6×6 cm, 28×28 mm,
 * 4×4 cm, 24×24 mm, 79×77 mm…), 2,396 cameras in all, and no amount of
 * scrolling a value list surfaces them as one group. Conversely "find me 6×9"
 * IS a single string and needs no derivation, which is why both facets ship —
 * they answer different questions and neither subsumes the other.
 *
 * The ratio is orientation-free (long side over short), so a 24×36 mm frame
 * and a 36×24 mm one bucket together. Boundaries are deliberately generous at
 * the square end: 79×77 mm is 1.026 and reads as square to anyone looking at
 * the picture, so the cut sits at 1.10 rather than demanding exactly 1:1.
 */
export function frameShape(frame: string): string {
  const m = /^([\d.]+)\s*[×x]\s*([\d.]+)/.exec(frame)
  if (!m) return ''
  const a = parseFloat(m[1]), b = parseFloat(m[2])
  if (!(a > 0) || !(b > 0)) return ''
  const r = Math.max(a, b) / Math.min(a, b)
  if (r < 1.10) return 'square'
  if (r < 1.32) return '5:4'
  if (r < 1.42) return '4:3'
  if (r < 1.65) return '3:2'
  if (r < 2.6) return 'wide'
  return 'pano'
}

function parseCatalog(f: CatalogFile): CatalogRecord[] {
  return f.records.map((r) => ({
    id: r[0],
    kind: r[1] === 'c' ? 'camera' : 'lens',
    name: r[2],
    manufacturer: r[3],
    year: r[4],
    confidence: r[5] === 'h' ? 'high' : r[5] === 'l' ? 'low' : 'medium',
    line: r[6],
    type: r[7],
    format: r[8],
    mounts: r[9],
    medium: r[10],
    traits: r[11] ?? [],
    frame: r[12] ?? '',
    shape: frameShape(r[12] ?? ''),
    focalMin: r[13] ?? 0,
    focalMax: r[14] ?? 0,
  }))
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path + CACHE_BUST)
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return res.json()
}

async function fetchJsonWithProgress<T>(
  path: string, onProgress: ((frac: number | null) => void) | null,
): Promise<T> {
  const res = await fetch(BASE + path + CACHE_BUST)
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  const total = Number(res.headers.get('Content-Length')) || 0
  if (!onProgress || !res.body || !total) {
    onProgress?.(null)
    return res.json()
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    onProgress(Math.min(1, received / total))
  }
  const buf = new Uint8Array(received)
  let off = 0
  for (const c of chunks) {
    buf.set(c, off)
    off += c.length
  }
  return JSON.parse(new TextDecoder().decode(buf))
}
