// The published JSON Schema's half of the contract: what we PUBLISH as our
// shape must be (a) exactly what the generator produces, (b) exactly what the
// asset actually looks like, and (c) versioned and dated in the changelog.
//
// (b) is the one that earns its keep. `validateAsset` checks structure and the
// cross-table invariants; it has never checked the spec VOCABULARIES, because
// until schema v1.0.0 they lived in the forge's private repo. So the published
// document is the first thing that states what `format` or `meter_type` may
// contain — and a published enum the data violates is worse than no enum at
// all, since an integrator will write code that trusts it.
//
// No ajv, deliberately. This is a git dependency: npm installs devDependencies
// on the consumer's machine to run `prepare`, so a devDependency here is not
// free — install weight is the stated reason camera-inventory once forked the
// engine rather than importing it. The checker below implements exactly the
// keyword set this document uses, and `unsupported keywords` fails the moment
// the document grows one it does not.

import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  buildAssetSchema, serializeAssetSchema, SCHEMA_VERSION, SCHEMA_RELEASED, ASSET_CONTRACT, parseJsonl,
} from '../src/engine/index'

const ROOT = join(__dirname, '..')
const SCHEMA_PATH = join(ROOT, 'schema', 'gearbook-asset.schema.json')
const CHANGELOG_PATH = join(ROOT, 'schema', 'CHANGELOG.md')
const DATA = join(ROOT, 'data', 'gearbook')

const schema = buildAssetSchema() as Record<string, any>

// ── a checker for the keywords this document uses, and only those ───────────

const ASSERTIONS = new Set([
  'type', 'enum', 'const', 'pattern', 'minLength', 'minItems', 'uniqueItems',
  'items', 'properties', 'required', 'additionalProperties', 'anyOf', 'allOf',
  '$ref', 'minimum', 'maximum', 'exclusiveMinimum',
])
/** Documentation only — carries no obligation for a validator. */
const ANNOTATIONS = new Set([
  '$schema', '$id', 'title', 'description', 'examples', 'deprecated', 'format', 'x-gearbook', '$defs',
])

const typeOf = (v: unknown): string =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v

const matchesType = (v: unknown, t: string) =>
  t === 'number' ? typeof v === 'number' : t === typeOf(v)

/** Returns the paths that failed. Empty means the value conforms. */
function check(value: unknown, node: any, path: string, root: any): string[] {
  if (node === true || node === undefined) return []
  const bad: string[] = []
  const fail = (why: string) => bad.push(`${path}: ${why}`)

  if (node.$ref) {
    const target = String(node.$ref).replace(/^#\//, '').split('/').reduce((o: any, k) => o?.[k], root)
    bad.push(...check(value, target, path, root))
  }
  if (node.allOf) for (const sub of node.allOf) bad.push(...check(value, sub, path, root))
  if (node.anyOf && !node.anyOf.some((sub: any) => check(value, sub, path, root).length === 0)) {
    fail(`matches none of ${node.anyOf.length} alternatives (got ${JSON.stringify(value)})`)
  }

  if (node.type) {
    const types = Array.isArray(node.type) ? node.type : [node.type]
    if (!types.some((t: string) => matchesType(value, t))) fail(`expected ${types.join('|')}, got ${typeOf(value)}`)
  }
  if (node.enum && !node.enum.includes(value as never)) fail(`${JSON.stringify(value)} is not in the vocabulary`)
  if (node.const !== undefined && value !== node.const) fail(`expected const ${JSON.stringify(node.const)}`)

  if (typeof value === 'string') {
    if (node.pattern && !new RegExp(node.pattern).test(value)) fail(`${JSON.stringify(value)} does not match ${node.pattern}`)
    if (node.minLength !== undefined && value.length < node.minLength) fail('shorter than minLength')
  }
  if (typeof value === 'number') {
    if (node.minimum !== undefined && value < node.minimum) fail(`${value} < minimum ${node.minimum}`)
    if (node.maximum !== undefined && value > node.maximum) fail(`${value} > maximum ${node.maximum}`)
    if (node.exclusiveMinimum !== undefined && value <= node.exclusiveMinimum) fail(`${value} <= exclusiveMinimum`)
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) fail(`fewer than ${node.minItems} items`)
    if (node.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) fail('items are not unique')
    if (node.items) value.forEach((v, i) => bad.push(...check(v, node.items, `${path}[${i}]`, root)))
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>
    for (const key of node.required ?? []) if (!(key in obj)) fail(`missing required "${key}"`)
    for (const [key, sub] of Object.entries(node.properties ?? {})) {
      if (key in obj) bad.push(...check(obj[key], sub, `${path}.${key}`, root))
    }
    if (node.additionalProperties === false) {
      for (const key of Object.keys(obj)) if (!(key in (node.properties ?? {}))) fail(`unexpected property "${key}"`)
    }
  }
  return bad
}

const validate = (rows: unknown[], def: string) =>
  rows.flatMap((row, i) => check(row, { $ref: `#/$defs/${def}` }, `${def}:${i + 1}`, schema))

// ── the shipped asset ───────────────────────────────────────────────────────

let cameras: unknown[], lenses: unknown[], aliases: unknown[], redirects: unknown[]
beforeAll(() => {
  const read = (f: string) => parseJsonl<unknown>(readFileSync(join(DATA, f), 'utf8'))
  cameras = read('cameras.jsonl')
  lenses = read('lenses.jsonl')
  aliases = read('aliases.jsonl')
  redirects = read('redirects.jsonl')
})

describe('the committed schema document is the one the generator produces', () => {
  it('is not stale', () => {
    // The exact failure that shipped a wrong dist/schema.js for two releases and
    // then failed the forge gate 4,086 times on a correct asset: a generated
    // artifact is committed, and nothing compares it to its own source. Run
    // `npm run build:schema`.
    //
    // Line endings are normalized before comparing. .gitattributes pins this
    // file to LF so the PUBLISHED bytes are the same on every platform, but a
    // contributor whose git predates that (or who sets core.autocrlf by hand)
    // would otherwise see this fail on a checkout that is entirely correct —
    // which is a false alarm on the one test whose whole job is to be believed.
    const lf = (s: string) => s.replace(/\r\n/g, '\n')
    expect(lf(readFileSync(SCHEMA_PATH, 'utf8'))).toBe(lf(serializeAssetSchema()))
  })

  it('uses no keyword the checker in this file cannot enforce', () => {
    // Without this, adding (say) `oneOf` to the document would silently go
    // unenforced and every conformance test below would keep passing while
    // testing less than it claims.
    const seen = new Set<string>()
    const walk = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(walk)
      if (!n || typeof n !== 'object') return
      for (const [k, v] of Object.entries(n)) {
        seen.add(k)
        if (ASSERTIONS.has(k) || k === '$defs') walk(v)
      }
    }
    // Only descend through schema-bearing keywords; `properties` keys are field
    // names, not keywords, so walk their VALUES.
    const walkSchema = (n: any): void => {
      if (!n || typeof n !== 'object') return
      for (const [k, v] of Object.entries(n)) {
        if (ANNOTATIONS.has(k) && k !== '$defs') continue
        seen.add(k)
        if (k === 'properties' || k === '$defs') Object.values(v as object).forEach(walkSchema)
        else if (k === 'items' || k === 'additionalProperties') walkSchema(v)
        else if (k === 'anyOf' || k === 'allOf') (v as unknown[]).forEach(walkSchema)
      }
    }
    walkSchema(schema)
    void walk
    const unsupported = [...seen].filter((k) => !ASSERTIONS.has(k) && !ANNOTATIONS.has(k))
    expect(unsupported, 'schema keywords with no enforcement in this test').toEqual([])
  })

  it('declares a version and date that agree with the source', () => {
    const doc = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'))
    expect(doc['x-gearbook'].schemaVersion).toBe(SCHEMA_VERSION)
    expect(doc['x-gearbook'].released).toBe(SCHEMA_RELEASED)
    expect(doc['x-gearbook'].assetContract).toBe(ASSET_CONTRACT)
    // MAJOR is the contract. A breaking change to one is a breaking change to
    // the other, and letting them drift would make the version meaningless.
    expect(SCHEMA_VERSION.split('.')[0]).toBe(String(ASSET_CONTRACT))
    expect(doc.$id).toContain(`/${SCHEMA_VERSION}/`)
  })

  it('names every asset file, and each $ref resolves', () => {
    const files = schema['x-gearbook'].files
    expect(Object.keys(files).sort()).toEqual(['aliases.jsonl', 'cameras.jsonl', 'lenses.jsonl', 'redirects.jsonl'])
    for (const entry of Object.values<any>(files)) {
      const def = entry.$ref.replace('#/$defs/', '')
      expect(schema.$defs[def], `${entry.$ref} does not resolve`).toBeTruthy()
    }
  })
})

describe('the changelog is the dated record it claims to be', () => {
  const changelog = () => readFileSync(CHANGELOG_PATH, 'utf8')

  it('has an entry for the current version, carrying its release date', () => {
    // "Tightly versioned and dated" is only true if it cannot be forgotten.
    // Bumping SCHEMA_VERSION without writing the entry fails here.
    const heading = new RegExp(`^## ${SCHEMA_VERSION.replace(/\./g, '\\.')} — ${SCHEMA_RELEASED}$`, 'm')
    expect(heading.test(changelog()), `no "## ${SCHEMA_VERSION} — ${SCHEMA_RELEASED}" heading in schema/CHANGELOG.md`).toBe(true)
  })

  it('lists versions newest-first, with no duplicates', () => {
    const versions = [...changelog().matchAll(/^## (\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/gm)].map((m) => [m[1], m[2]] as const)
    expect(versions.length, 'no version headings found').toBeGreaterThan(0)
    expect(versions[0][0]).toBe(SCHEMA_VERSION)
    expect(new Set(versions.map((v) => v[0])).size).toBe(versions.length)
    const rank = (v: string) => v.split('.').map(Number).reduce((a, n) => a * 1000 + n, 0)
    for (let i = 1; i < versions.length; i++) {
      expect(rank(versions[i - 1][0]), `${versions[i - 1][0]} must sort above ${versions[i][0]}`).toBeGreaterThan(rank(versions[i][0]))
      expect(versions[i - 1][1] >= versions[i][1], 'dates must not go backwards').toBe(true)
    }
  })
})

describe('the shipped asset conforms to the schema we publish', () => {
  // A published constraint the data breaks is a trap: an integrator writes
  // `match format { … }` over our enum and it throws on a real row. So this is
  // EMPTY, and the way to keep it empty is to fix the record upstream — never
  // to widen the vocabulary, which converts a bug into a permanent public
  // promise.
  //
  // It held six ids when the schema was first published (2026-08-14): one
  // `meter_type` of "electronic" (a shutter, not a meter cell) and five
  // `fixed_lens.lens_type` values — pinhole, fisheye, interchangeable,
  // quadruple — each answering a different question than the field asks. The
  // lens TABLE was clean on all 5,004 rows; only the embedded object had
  // drifted, because one field was validated in one place and not the other.
  // All six are corrected in corrections/2026-08-schema-v1-conformance.jsonl.
  const KNOWN_DEVIATIONS = new Map<string, string>([])

  const idOf = (row: unknown) => String((row as { id?: string }).id ?? '')
  const failuresIn = (rows: unknown[], def: string) =>
    rows
      .map((row, i) => ({ id: idOf(row), issues: check(row, { $ref: `#/$defs/${def}` }, `${def}:${i + 1}`, schema) }))
      .filter((f) => f.issues.length)

  it('every camera record validates', () => {
    const unexpected = failuresIn(cameras, 'camera').filter((f) => !KNOWN_DEVIATIONS.has(f.id))
    expect(unexpected.flatMap((f) => f.issues).slice(0, 20)).toEqual([])
  })

  it('every lens record validates', () => {
    expect(validate(lenses, 'lens').slice(0, 20)).toEqual([])
  })

  it('every alias row validates', () => {
    expect(validate(aliases, 'alias').slice(0, 20)).toEqual([])
  })

  it('every redirect row validates', () => {
    expect(validate(redirects, 'redirect').slice(0, 20)).toEqual([])
  })

  it('the known deviations are still exactly these, and no more', () => {
    // A ratchet on IDENTITY, not on a count — a count lets a newly broken
    // record slide in behind a fixed one. Fix a record and this fails, telling
    // you to delete its line; break a new one and it fails naming that one.
    const failing = [...failuresIn(cameras, 'camera'), ...failuresIn(lenses, 'lens')].map((f) => f.id)
    expect(failing.sort()).toEqual([...KNOWN_DEVIATIONS.keys()].sort())
  })

  it('holds the invariants the document claims, beyond what a per-line schema can say', () => {
    // x-gearbook.invariants promises six cross-record rules. Five are enforced
    // by validateAsset (contract.test.ts). The sixth — lens_mount XOR
    // fixed_lens — was claimed by the private forge schema and never checked
    // anywhere, so it is checked here rather than merely asserted in prose.
    //
    // It found one: the Voigtländer Ultramatic, a Deckel-mount interchangeable
    // body carrying a Color-Skopar as though it were permanently attached. The
    // asset has 12,401 fixed_lens objects and one of them was a kit lens.
    const both = cameras
      .filter((c) => {
        const d = (c as { data: Record<string, unknown> }).data
        return d.lens_mount != null && d.fixed_lens != null
      })
      .map((c) => `${idOf(c)} ${(c as { name: string }).name}`)
    expect(both).toEqual([])
  })

  it('a fabricated bad row is actually caught — the checker is not vacuous', () => {
    const rot = { id: 'nope', name: '', recommended_name: 'x', gearbook_version: 'yesterday', confidence: 'perfect', data: { format: '135', body_type: 'folder' } }
    const issues = check(rot, { $ref: '#/$defs/camera' }, 'fake:1', schema)
    expect(issues.length).toBeGreaterThanOrEqual(6)
    expect(issues.join(' ')).toMatch(/vocabulary/)
  })
})
