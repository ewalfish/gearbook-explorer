// View renderers — landing, search results, spec sheets, browse.
// Each returns HTML (all record data escaped) and wires events after mount.

import { getEngine, getFacets, loadCatalog, loadRecord } from './data'
import { fmtFocal } from './format'
import { slugify } from './engine/normalize'
import { BODY_TYPE_LABELS, TRAIT_LABELS } from './engine/schema'
import { mapLegacyParams } from './legacy-params'
import {
  esc, navHtml, footerHtml, hitRowHtml, recordHref,
  attachTypeahead, attachNavSearch, SEARCH_ICON, EXTERNAL_ICON,
} from './ui'
import type { CatalogRecord, GearRecord, Kind, Variant } from './types'
import type { BodyType, Trait } from './engine/schema'

const app = () => document.getElementById('app')!

const REPO_URL = 'https://github.com/ewalfish/gearbook-explorer'

/**
 * Finding 8: every facet/chip/sort click re-renders the whole browse page,
 * and main.ts's route() unconditionally scrolls to top afterward — dropping
 * a keyboard user back to page 1 after every refinement. Set by the click
 * (see renderBrowse's delegated listener) just before the browser's own
 * hash navigation fires; read once by the render that follows, then
 * cleared. A route-level entry into browse (landing search, a pasted URL)
 * never sets this, so it keeps the normal scroll-to-top.
 */
let pendingRestore: { facet: string; scrollY: number } | null = null

/** Prefilled GitHub issue-form link for a record correction. */
function correctionIssueHref(name: string, kind: Kind, id: string): string {
  const params = new URLSearchParams({
    template: 'correction.yml',
    title: `[correction] ${name}`,
    record: `${name} (${kind} ${id})`,
  })
  return `${REPO_URL}/issues/new?${params.toString()}`
}

// ── Landing ────────────────────────────────────────────────────────────────

export function renderLanding(): void {
  const f = getFacets()
  const counts = f?.counts
  const fmt = (n: number) => n.toLocaleString('en-US')
  const sub = counts
    ? `Type a name — even misspelled, even a nickname. ${fmt(counts.cameras)} cameras, ${fmt(counts.lenses)} lenses, ${fmt(counts.aliases)} cross-market names.`
    : 'Type a name — even misspelled, even a nickname.'
  const curated = (f?.curated ?? []).map((c) => `
    <a class="gb-entry" href="${esc(c.href)}">
      <span class="gb-entry-kicker">${esc(c.kicker)}</span>
      <span class="gb-entry-title">${esc(c.title)}</span>
      <span class="text-muted gb-entry-meta">${fmt(c.count)} ${esc(c.unit)} <span class="gb-arrow">→</span></span>
    </a>`).join('')

  document.title = 'Gearbook Explorer'
  app().innerHTML = `
  <div class="page">
    ${navHtml(null, false)}
    <div class="hero">
      <div class="kicker">Fact-only spec index · v${esc(f?.version ?? '…')}</div>
      <h1 class="hero-h1">Find any camera or lens.</h1>
      <p class="text-muted hero-sub">${esc(sub)}</p>
      <div class="hero-search" data-typeahead-hero>
        ${SEARCH_ICON}
        <input type="search" placeholder='Search "AE-1", "µ-II", "Rolleiflex 2,8", "Autoboy"…'
          aria-label="Search cameras and lenses" role="combobox" aria-expanded="false"
          aria-haspopup="listbox" aria-autocomplete="list" autocomplete="off" autofocus>
        <span class="kbd-chip" aria-hidden="true">↵</span>
      </div>
      <p class="text-muted hero-status" id="index-status" hidden></p>
      <div class="hero-browse-cta">
        <a class="btn btn-primary btn-lg" href="#/browse">Browse</a>
      </div>
    </div>
    <div class="curated">
      <div class="section-label">
        <h6>Start exploring</h6>
        <a href="#/browse?facet=manufacturer" class="section-link">All manufacturers →</a>
      </div>
      <div class="curated-grid">${curated}</div>
    </div>
    ${footerHtml()}
  </div>`

  const heroBox = app().querySelector<HTMLElement>('[data-typeahead-hero]')
  if (heroBox) attachTypeahead(heroBox, { hero: true })
  app().querySelector('input')?.focus()
}

/** Determinate index-loading state (PRD §6). */
export function updateIndexStatus(frac: number | null, ready: boolean): void {
  const el = document.getElementById('index-status')
  if (!el) return
  if (ready) {
    el.hidden = true
  } else {
    el.hidden = false
    el.textContent = frac === null
      ? 'Loading search index…'
      : `Loading search index… ${Math.round(frac * 100)}%`
  }
}

// ── Full search results ────────────────────────────────────────────────────

export async function renderSearch(q: string): Promise<void> {
  document.title = q ? `${q} — Gearbook` : 'Search — Gearbook'
  await loadCatalog()
  const engine = getEngine()
  const hits = engine && q ? engine.search(q, 50) : []
  const rows = hits.map((h) => hitRowHtml(h, false)).join('')
  app().innerHTML = `
  <div class="page">
    ${navHtml(null, false)}
    <div class="search-page">
      <div class="hero-search hero-search-open" data-typeahead-hero>
        ${SEARCH_ICON}
        <input type="search" aria-label="Search cameras and lenses" role="combobox"
          aria-expanded="false" aria-haspopup="listbox" aria-autocomplete="list" autocomplete="off">
        <span class="text-muted result-count">${hits.length ? `${hits.length}${hits.length === 50 ? '+' : ''} matches` : ''}</span>
      </div>
      <div class="results-list" role="list">
        ${rows || (q ? `<p class="text-muted empty-note">No matches for “${esc(q)}”. Check the spelling — or try just the model name, like “AE-1” or “K1000”.</p>` : `<p class="text-muted empty-note">Type a camera or lens name above.</p>`)}
      </div>
    </div>
    ${footerHtml()}
  </div>`
  const box = app().querySelector<HTMLElement>('[data-typeahead-hero]')
  if (box) attachTypeahead(box, { hero: true, initial: q })
}

// ── Spec sheets ────────────────────────────────────────────────────────────

function dtDd(label: string, valueHtml: string): string {
  return `<dt>${esc(label)}</dt><dd>${valueHtml}</dd>`
}

function browseMountHref(mount: string): string {
  return `#/browse?mount=${encodeURIComponent(slugify(mount))}`
}

/**
 * One spec-sheet row, kept structured rather than pre-joined HTML — the
 * wide-desktop page lays the same rows out as a paired grid instead of a
 * simple list, and both need a field count without re-parsing markup.
 */
interface SpecRow {
  label: string
  valueHtml: string
}

// Field-level accessors shared by the spec table AND the at-a-glance /
// key-fact cells further down: a value shown in two places on the page
// comes from one of these, never a second reimplementation that can
// silently disagree with the table (the project's house failure mode).

function typeBitsText(d: GearRecord['data']): string {
  return [
    d.format && d.format !== 'digital' ? d.format : '',
    d.body_type ? (BODY_TYPE_LABELS[d.body_type as BodyType] ?? d.body_type) : '',
  ].filter(Boolean).join(' ')
}

function mediumParts(d: GearRecord['data']): { takes: string; full: string } {
  if (!d.medium) return { takes: '', full: '' }
  const takes = d.medium === 'film' ? (d.format && d.format !== 'digital' ? `${d.format} film` : 'film') : d.medium
  const full = [takes, d.frame_size ? `${d.frame_size} frame` : ''].filter(Boolean).join(' · ')
  return { takes, full }
}

function batteryText(d: GearRecord['data']): string {
  return d.batteries?.length ? d.batteries.join(' / ') : ''
}

/** The camera's "Lens" fact: the mount name if interchangeable, else the
 *  fixed lens's aperture prefixed "Fixed" — reads the same fields the spec
 *  table's "Lens mount" / "Fixed lens" rows read, just below. */
function lensGlanceText(d: GearRecord['data']): string {
  if (d.lens_mount) return d.lens_mount
  if (d.fixed_lens) {
    const ap = d.fixed_lens.max_aperture
    return ap ? `Fixed · ${ap}` : 'Fixed'
  }
  return ''
}

function apertureRangeText(d: GearRecord['data']): string {
  if (!d.max_aperture) return ''
  return d.min_aperture ? `${d.max_aperture} – ${d.min_aperture}` : d.max_aperture
}

function cameraSpecFields(d: GearRecord['data']): SpecRow[] {
  const rows: SpecRow[] = []
  const typeBits = typeBitsText(d)
  if (typeBits) rows.push({ label: 'Type', valueHtml: esc(typeBits) })
  if (d.traits?.length) {
    // Finding 11: plain comma-separated red text didn't read as clickable.
    // The .chip pill (already the browse page's language for "this filters
    // the catalog") signals it; .chip-link adds a hover state since these,
    // unlike a chip's usual ✕-to-remove use, are plain navigation.
    const links = d.traits
      .map((t) => `<a class="chip chip-link" href="#/browse?traits=${encodeURIComponent(t)}">${esc(TRAIT_LABELS[t as Trait] ?? t)}</a>`)
      .join('')
    rows.push({ label: 'Traits', valueHtml: `<span class="chip-row">${links}</span>` })
  }
  const medium = mediumParts(d)
  if (medium.full) rows.push({ label: 'Medium · Format', valueHtml: esc(medium.full) })
  if (d.lens_mount) {
    rows.push({ label: 'Lens mount', valueHtml: `<a href="${browseMountHref(d.lens_mount)}">${esc(d.lens_mount)}</a>` })
  } else if (d.fixed_lens) {
    const fl = d.fixed_lens
    const focal = fmtFocal(fl.focal_length, fl.focal_min_mm, fl.focal_max_mm)
    const flName = (fl.name ?? '').replace(/\s*-\s*$/, '').trim()
    const bits = [flName !== '-' ? flName : '', focal, fl.max_aperture ?? '']
      .filter(Boolean).join(' · ')
    if (bits) rows.push({ label: 'Fixed lens', valueHtml: esc(bits) })
  }
  if (d.shutter_type) rows.push({ label: 'Shutter', valueHtml: esc(cap(d.shutter_type)) })
  if (d.shutter_speeds) rows.push({ label: 'Speeds', valueHtml: esc(d.shutter_speeds) })
  if (d.metered != null) {
    const m = d.metered
      ? ['Metered', d.meter_type ? `${d.meter_type} meter` : ''].filter(Boolean).join(' · ')
      : 'Unmetered'
    rows.push({ label: 'Metering', valueHtml: esc(m) })
  }
  const battery = batteryText(d)
  if (battery) rows.push({ label: 'Battery', valueHtml: esc(battery) })
  if (d.sensor_tech || d.sensor_size || d.sensor_resolution_mp) {
    const s = [
      d.sensor_resolution_mp ? `${d.sensor_resolution_mp} MP` : '',
      d.sensor_tech ?? '', d.sensor_size ? `${d.sensor_size}` : '',
    ].filter(Boolean).join(' · ')
    rows.push({ label: 'Sensor', valueHtml: esc(s) })
  }
  // Body-only grams for interchangeable-lens bodies, the complete camera for
  // fixed-lens ones — the shipping-estimate fact, so it reads as a weight,
  // not a bare number.
  if (d.weight_g) rows.push({ label: 'Weight', valueHtml: esc(`${d.weight_g} g`) })
  if (d.country) rows.push({ label: 'Country', valueHtml: esc(d.country) })
  const years = yearsRange(d)
  if (years) rows.push({ label: 'Years', valueHtml: esc(years) })
  return rows
}

function lensSpecFields(d: GearRecord['data']): SpecRow[] {
  const rows: SpecRow[] = []
  if (d.mounts?.length) {
    const links = d.mounts.map((m) => `<a href="${browseMountHref(m)}">${esc(m)}</a>`).join(', ')
    rows.push({ label: 'Mount', valueHtml: links })
  }
  const focal = fmtFocal(d.focal_length, d.focal_min_mm, d.focal_max_mm, ' – ')
  if (focal) rows.push({ label: 'Focal length', valueHtml: esc(focal.replace(/mm$/, ' mm')) })
  if (d.lens_type) rows.push({ label: 'Type', valueHtml: esc(cap(d.lens_type)) })
  const aperture = apertureRangeText(d)
  if (aperture) rows.push({ label: 'Aperture', valueHtml: esc(aperture) })
  if (d.filter_size) rows.push({ label: 'Filter size', valueHtml: esc(`${d.filter_size} mm`) })
  if (d.elements_groups) rows.push({ label: 'Elements / groups', valueHtml: esc(d.elements_groups) })
  if (d.min_focus) rows.push({ label: 'Min focus', valueHtml: esc(d.min_focus) })
  // Bare-lens grams — no caps, no hood.
  if (d.weight_g) rows.push({ label: 'Weight', valueHtml: esc(`${d.weight_g} g`) })
  const years = yearsRange(d)
  if (years) rows.push({ label: 'Years', valueHtml: esc(years) })
  return rows
}

/** The simple two-column <dl> — 2a's measure, also the fallback down to
 *  phone width. */
function specDlSimpleHtml(fields: SpecRow[]): string {
  return fields.map((f) => dtDd(f.label, f.valueHtml)).join('')
}

/**
 * The wide-desktop (2b) paired <dl>: fields flow down the left label/value
 * pair, then down the right one, so a short record reads as a compact block
 * instead of a tall thin list. An odd trailing field leaves one filler
 * dt/dd pair on the right — `.spec-filler` drops its border-bottom there,
 * or a rule dangles under nothing (a defect caught in design review; see
 * the change order).
 */
function specDlPairedHtml(fields: SpecRow[]): string {
  const rowCount = Math.ceil(fields.length / 2)
  const left = fields.slice(0, rowCount)
  const right = fields.slice(rowCount)
  const cells: string[] = []
  for (let i = 0; i < rowCount; i++) {
    cells.push(dtDd(left[i].label, left[i].valueHtml))
    const r = right[i]
    cells.push(r ? dtDd(r.label, r.valueHtml) : '<dt class="spec-filler"></dt><dd class="spec-filler"></dd>')
  }
  return cells.join('')
}

// ── At-a-glance cells / identity-band key facts ─────────────────────────────
//
// Both pick from the SAME per-kind fact map built above (typeBitsText,
// mediumParts, batteryText, lensGlanceText, apertureRangeText, fmtFocal) —
// only the slot count and the priority order differ between the 4-cell
// at-a-glance strip (2a) and the up-to-3 identity-band key facts (2b).

type FactName = 'Takes' | 'Frame' | 'Battery' | 'Lens' | 'Type' | 'Mount' | 'Focal' | 'Aperture'
interface FactCell { kicker: FactName; value: string }

function cameraFactMap(d: GearRecord['data']): Partial<Record<FactName, string>> {
  const map: Partial<Record<FactName, string>> = {}
  const { takes } = mediumParts(d)
  if (takes) map.Takes = takes
  if (d.frame_size) map.Frame = d.frame_size
  const battery = batteryText(d)
  if (battery) map.Battery = battery
  const lens = lensGlanceText(d)
  if (lens) map.Lens = lens
  const type = typeBitsText(d)
  if (type) map.Type = type
  return map
}

function lensFactMap(d: GearRecord['data']): Partial<Record<FactName, string>> {
  const map: Partial<Record<FactName, string>> = {}
  if (d.mounts?.length) {
    map.Mount = d.mounts.length > 1 ? `${d.mounts[0]} +${d.mounts.length - 1}` : d.mounts[0]
  }
  const focal = fmtFocal(d.focal_length, d.focal_min_mm, d.focal_max_mm, ' – ')
  if (focal) map.Focal = focal.replace(/mm$/, ' mm')
  const aperture = apertureRangeText(d)
  if (aperture) map.Aperture = aperture
  if (d.lens_type) map.Type = cap(d.lens_type)
  return map
}

function factMap(kind: Kind, d: GearRecord['data']): Partial<Record<FactName, string>> {
  return kind === 'camera' ? cameraFactMap(d) : lensFactMap(d)
}

// Per the change order: 2a's 4 cells are exactly format/battery/lens-or-mount/type.
// 2b's up to 3 key facts prioritize Frame ahead of Lens/Type instead — the
// identity band is a different piece of real estate than the at-a-glance
// strip, not the same cells truncated.
const GLANCE_ORDER: Record<Kind, FactName[]> = {
  camera: ['Takes', 'Battery', 'Lens', 'Type'],
  lens: ['Mount', 'Focal', 'Aperture', 'Type'],
}
const KEY_FACT_ORDER: Record<Kind, FactName[]> = {
  camera: ['Takes', 'Frame', 'Battery', 'Lens', 'Type'],
  lens: ['Mount', 'Focal', 'Aperture', 'Type'],
}

/** Picks up to `max` facts off `map`, in `order` — skipping any name whose
 *  field is unrecorded rather than showing an empty cell. */
function pickFacts(map: Partial<Record<FactName, string>>, order: FactName[], max: number): FactCell[] {
  const cells: FactCell[] = []
  for (const name of order) {
    const value = map[name]
    if (value) cells.push({ kicker: name, value })
    if (cells.length >= max) break
  }
  return cells
}

function glanceCellHtml(cell: FactCell): string {
  return `<div class="glance-cell"><div class="glance-kicker">${esc(cell.kicker)}</div><div class="glance-value">${esc(cell.value)}</div></div>`
}

function glanceStripHtml(cells: FactCell[]): string {
  if (!cells.length) return ''
  return `<div class="glance-strip">${cells.map(glanceCellHtml).join('')}</div>`
}

function bandFactsHtml(cells: FactCell[]): string {
  return cells
    .map((c, i) => `${i > 0 ? '<div class="band-fact-divider"></div>' : ''}<div><div class="band-fact-kicker">${esc(c.kicker)}</div><div class="band-fact-value">${esc(c.value)}</div></div>`)
    .join('')
}

// Record pages once carried two "filler" panels, "Shooting it today" and
// "Checking one in hand", that assembled prose out of recorded fields. Both
// are gone (v4.2.1 and v5.2.0). They failed the same way: every field they
// read — medium, sensor_resolution_mp, battery, shutter_speeds, metered,
// meter_type — is ALREADY a row in the spec table directly above them, so a
// panel rendered "Shutter speeds: 1-1/1000." underneath a Speeds row reading
// "1-1/1000". That is not synthesis, it is the same fact retyped as a
// sentence. If a line does not tell the reader something the row above it did
// not already say, it does not belong on the page.


/**
 * Focal-length presets. The bands are wide on purpose: under containment a
 * narrow band excludes essentially every zoom (the median zoom spans 100mm),
 * so these are sized to stay populated rather than to be optically exact. A
 * user who genuinely wants 40–55mm types it into the custom range instead.
 */
export const FOCAL_PRESETS: ReadonlyArray<readonly [string, string, number, number]> = [
  ['wide', 'Wide (under 35mm)', 0, 34.9],
  ['normal', 'Normal (35–70mm)', 35, 70],
  ['short-tele', 'Short tele (70–135mm)', 70, 135],
  ['tele', 'Tele (135mm+)', 135, Infinity],
]

/** A preset key, or an explicit `min-max` in mm. Returns null when unparseable,
 *  so a hand-edited URL degrades to "no focal filter" rather than to zero rows. */
export function parseFocalBand(raw: string | null): [number, number] | null {
  if (!raw) return null
  const preset = FOCAL_PRESETS.find((p) => p[0] === raw)
  if (preset) return [preset[2], preset[3]]
  const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(raw)
  if (!m) return null
  const lo = parseFloat(m[1]), hi = parseFloat(m[2])
  if (!(hi >= lo)) return null
  return [lo, hi]
}

/** Labels for the derived frame-shape buckets — see frameShape() in data.ts. */
export const SHAPE_LABELS: Readonly<Record<string, string>> = {
  'square': 'Square (1:1)',
  '5:4': '5:4',
  '4:3': '4:3',
  '3:2': '3:2',
  'wide': 'Wide',
  'pano': 'Panoramic',
}


/**
 * The rail's "Browse from here" tags (2b) — real facet queries only, in the
 * set browse actually supports: format, body type, traits, medium, mount,
 * manufacturer, frame size, frame shape, focal length, decade. Country and
 * metering are NOT browse facets and never appear here. Only a field this
 * record actually has gets a tag.
 */
function browseFromHereTags(kind: Kind, d: GearRecord['data']): string {
  const tags: { href: string; label: string }[] = []
  if (kind === 'camera') {
    if (d.format && d.format !== 'digital') tags.push({ href: `#/browse?format=${encodeURIComponent(d.format)}`, label: d.format })
    if (d.body_type) tags.push({ href: `#/browse?body=${encodeURIComponent(d.body_type)}`, label: BODY_TYPE_LABELS[d.body_type as BodyType] ?? d.body_type })
    for (const t of d.traits ?? []) tags.push({ href: `#/browse?traits=${encodeURIComponent(t)}`, label: TRAIT_LABELS[t as Trait] ?? t })
    if (d.medium) tags.push({ href: `#/browse?medium=${encodeURIComponent(d.medium)}`, label: cap(d.medium) })
    if (d.lens_mount) tags.push({ href: browseMountHref(d.lens_mount), label: d.lens_mount })
  } else {
    for (const m of d.mounts ?? []) tags.push({ href: browseMountHref(m), label: m })
  }
  if (d.manufacturer) tags.push({ href: `#/browse?manufacturer=${encodeURIComponent(slugify(d.manufacturer))}`, label: d.manufacturer })
  if (!tags.length) return ''
  const links = tags.map((t) => `<a class="tag tag-outline" href="${t.href}">${esc(t.label)}</a>`).join('')
  return `<div><h6>Browse from here</h6><div class="rail-tags">${links}</div></div>`
}

const MARKET_LABEL: Record<string, string> = {
  us: 'US', intl: 'International', eu: 'Europe', jp: 'Japan',
}

/**
 * "Also sold as …" under the heading.
 *
 * The heading already carries the merged label, but a slash form only tells you
 * the names exist — not which market each belongs to. A buyer who arrived
 * searching "Espio 70" needs to see, in words, that this is the same camera
 * they were looking at somewhere else. That confirmation is the whole reason
 * the cross-market work exists; without it the page is a dead end for anyone
 * who came by the other name.
 */
function alsoKnownAsHtml(rec: GearRecord): string {
  const others = (rec.data.market_names ?? []).filter((m) => m.name !== rec.name)
  if (!others.length) return ''
  const parts = others.map(
    (m) => `<strong>${esc(m.name)}</strong>${MARKET_LABEL[m.market] ? ` <span class="text-muted">(${MARKET_LABEL[m.market]})</span>` : ''}`,
  )
  return `<div class="detail-aka text-muted">Also sold as ${parts.join(' · ')}</div>`
}

function variantsHtml(variants: Variant[]): string {
  if (!variants.length) return ''
  const cols = variants.length === 1 ? 1 : variants.length === 2 || variants.length === 4 ? 2 : 3
  const cells = variants.map((v) => `
    <div class="variant-cell${v.premium ? ' is-premium' : ''}">
      <div class="variant-head">
        <h5>${esc(v.name)}</h5>
        <span class="tag ${v.premium ? 'tag-accent' : 'tag-neutral'}">${v.premium ? 'PREMIUM' : 'STANDARD'}</span>
      </div>
      <p>${esc(v.tell)}</p>
    </div>`).join('')
  return `
  <section class="variants">
    <div class="section-label">
      <h4>Variants</h4>
      <span class="text-muted variants-note">Tells are how to identify the one in hand — not valuation claims.</span>
    </div>
    <div class="variants-grid cols-${cols}">${cells}</div>
  </section>`
}

function relatedListHtml(title: string, note: string, items: CatalogRecord[]): string {
  if (!items.length) return ''
  const rows = items.map((r) => `
    <a class="gb-related" href="${recordHref(r)}"><span>${esc(r.name)}</span><span class="text-muted gb-arrow">→</span></a>`).join('')
  return `<div><h6>${esc(title)}${note ? ` <span class="h6-note text-muted">— ${esc(note)}</span>` : ''}</h6>${rows}</div>`
}

function yearsRange(d: GearRecord['data']): string {
  if (d.year_introduced && d.year_discontinued) return `${d.year_introduced} – ${d.year_discontinued}`
  if (d.year_introduced) return `${d.year_introduced}`
  return ''
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * Year-proximity distance for relatedness sorts (finding 9) — a record with
 * no year is always farthest away, never mistaken for a same-year match by
 * collapsing to a 0 diff. `baseYear` of 0 (the anchor record itself has no
 * year) makes proximity meaningless, so every dated record ties at 0 rather
 * than one arbitrarily outranking another.
 */
function yearDistance(year: number, baseYear: number): number {
  if (!year) return Infinity
  if (!baseYear) return 0
  return Math.abs(year - baseYear)
}

/**
 * Comparator form of yearDistance. Two undated records both measure
 * Infinity, and Infinity - Infinity is NaN — which a sort comparator must
 * never return — so equality short-circuits to 0 first.
 */
function yearCmp(a: number, b: number, baseYear: number): number {
  const da = yearDistance(a, baseYear)
  const db = yearDistance(b, baseYear)
  if (da === db) return 0
  return da - db
}

/**
 * Freeform-value fallback formatter — dash-to-space, no casing table. Used
 * for lens types (never enumerated, so there is no label map for them) and
 * as the fallback for anything BODY_TYPE_LABELS/TRAIT_LABELS doesn't cover.
 * Used to also carry `slr`/`tlr`/`point-and-shoot` camera_type casing; that
 * vocabulary has its own label maps now (BODY_TYPE_LABELS, TRAIT_LABELS),
 * so this function no longer needs to know it.
 */
function prettyType(t?: string): string {
  if (!t) return ''
  return t.replace(/-/g, ' ')
}

export async function renderDetail(kind: Kind, id: string): Promise<void> {
  app().innerHTML = `<div class="page">${navHtml(kind === 'camera' ? 'cameras' : 'lenses', true)}<div class="detail-loading text-muted">Loading…</div>${footerHtml()}</div>`
  attachNavSearch(app())
  const [rec, catalog] = await Promise.all([loadRecord(id), loadCatalog()])
  if (!rec) {
    app().querySelector('.detail-loading')!.innerHTML =
      `Record not found. <a href="#/">Back to search</a> — the id may predate the current data version.`
    return
  }
  const d = rec.data
  const variants = rec.data.variants ?? rec.variants ?? []
  document.title = `${rec.name} — Gearbook`

  const metaBits = [
    d.manufacturer,
    kind === 'lens' && d.mounts?.length ? `${d.mounts[0]} mount` : '',
    d.country,
    yearsRange(d).replace(/ /g, ''),
  ].filter(Boolean).join(' · ')

  const mounts = kind === 'camera' ? (d.lens_mount ? [d.lens_mount] : []) : (d.mounts ?? [])
  const recType = kind === 'camera' ? (d.body_type ?? '') : (d.lens_type ?? '')
  const recTraits = d.traits ?? []
  const recYear = d.year_introduced ?? 0
  const sameMfr = catalog
    .filter((r) => r.manufacturer === d.manufacturer && r.kind === kind && r.id !== id)
    .sort((a, b) => {
      const ta = a.type === recType ? 0 : 1
      const tb = b.type === recType ? 0 : 1
      if (ta !== tb) return ta - tb
      // Trait overlap tiebreak: more shared traits sorts first.
      const oa = recTraits.filter((t) => a.traits.includes(t)).length
      const ob = recTraits.filter((t) => b.traits.includes(t)).length
      if (oa !== ob) return ob - oa
      // `a.year || recYear` was the old fallback here — it scored an UNDATED
      // record as distance 0, beating every genuinely close sibling (year-0
      // EOS Rebels led the 1976 AE-1's rail). Undated sorts last instead.
      if (recYear) return yearCmp(a.year, b.year, recYear)
      return 0
    })
    .slice(0, 4)
  const crossKind: Kind = kind === 'camera' ? 'lens' : 'camera'
  // Finding 9: catalog order is arbitrary (import order, not relevance) —
  // sort so a same-maker match leads, then by closeness in time to this
  // record, before slicing to 4. Same comparator shape as `sameMfr` above
  // (bucket first, numeric tiebreak second) but with its own bucket
  // (manufacturer, not type/traits) since these are cross-kind matches.
  const mountMatches = mounts.length
    ? catalog
        .filter((r) => r.kind === crossKind && r.mounts.some((m) => mounts.some((mm) => m.toLowerCase() === mm.toLowerCase())))
        .sort((a, b) => {
          const ma = a.manufacturer === d.manufacturer ? 0 : 1
          const mb = b.manufacturer === d.manufacturer ? 0 : 1
          if (ma !== mb) return ma - mb
          return yearCmp(a.year, b.year, recYear)
        })
        .slice(0, 4)
    : []
  const primaryMount = mounts[0] ?? ''

  const crumbsInner = `<a href="#/browse?kind=${kind}">${kind === 'camera' ? 'Cameras' : 'Lenses'}</a><span class="text-muted"> / </span><a href="#/browse?manufacturer=${encodeURIComponent(slugify(d.manufacturer ?? ''))}">${esc(d.manufacturer ?? '')}</a>`

  const specFields = kind === 'camera' ? cameraSpecFields(d) : lensSpecFields(d)
  const fieldCount = specFields.length
  const isPartial = rec.confidence !== 'high'
  // Confidence surfaces only as "partial specs" (completeness, not quality)
  // — there is deliberately no "complete specs" label for the high-
  // confidence case, only silence.
  const partialNote = isPartial ? '<span class="text-muted partial-note">Partial specs</span>' : ''
  const partialNoteWithCount = isPartial
    ? `<span class="text-muted partial-note">Partial specs · ${fieldCount} field${fieldCount === 1 ? '' : 's'}</span>`
    : ''

  // (correction links are the second permitted outbound class: the repo's
  // issue form, prefilled with the record identity)
  // manual_url is the only permitted outbound URL class (PRD §3.3) — and only
  // ever as an http(s) link, never embedded or proxied.
  const manualBtn = d.manual_url && /^https?:\/\//i.test(d.manual_url)
    ? `<a class="btn btn-secondary manual-btn" href="${esc(d.manual_url)}" target="_blank" rel="noopener">Manual ${EXTERNAL_ICON}</a>`
    : ''

  const relatedRailHtml = `
    ${relatedListHtml(`More from ${d.manufacturer ?? 'this maker'}`, '', sameMfr)}
    ${relatedListHtml(
      kind === 'camera' ? `${primaryMount} lenses` : `${primaryMount} bodies`,
      kind === 'camera' ? 'fits this mount' : 'fits this lens',
      mountMatches,
    )}`

  const correctionLinkHtml = `<a href="${esc(correctionIssueHref(rec.name, kind, rec.id))}" target="_blank" rel="noopener">Report a correction ${EXTERNAL_ICON}</a>`

  const kindTagHtml = `<span class="tag ${kind === 'camera' ? 'tag-neutral' : 'tag-outline'}">${kind === 'camera' ? 'CAMERA' : 'LENS'}</span>`

  // Decided at render time, not reactively — same precedent as renderBrowse's
  // isMobile: a resize mid-visit doesn't re-lay the page out, only the next
  // navigation does.
  const isWide = window.matchMedia('(min-width: 1400px)').matches

  if (isWide) {
    const keyFacts = pickFacts(factMap(kind, d), KEY_FACT_ORDER[kind], 3)
    app().innerHTML = `
    <div class="page">
      ${navHtml(kind === 'camera' ? 'cameras' : 'lenses', true)}
      <div class="detail-band">
        <div class="crumbs">${crumbsInner}</div>
        <div class="band-grid">
          <div>
            <div class="detail-tags">
              ${kindTagHtml}
              ${partialNoteWithCount}
            </div>
            <h1 class="band-h1">${esc(rec.recommended_name)}</h1>
            <div class="text-muted detail-meta">${esc(metaBits)}</div>
            ${alsoKnownAsHtml(rec)}
          </div>
          <div class="band-facts">
            ${bandFactsHtml(keyFacts)}
            ${manualBtn}
          </div>
        </div>
      </div>
      <div class="band-body">
        <div class="band-main">
          <div class="spec-head-row">
            <h6>Specification</h6>
          </div>
          <dl class="spec-dl-paired">${specDlPairedHtml(specFields)}</dl>
          ${variantsHtml(variants)}
        </div>
        <aside class="band-rail">
          ${relatedRailHtml}
          ${browseFromHereTags(kind, d)}
          <div class="rail-correction"><span class="text-muted">Spotted an error? </span>${correctionLinkHtml}</div>
        </aside>
      </div>
      ${footerHtml()}
    </div>`
  } else {
    const glanceStrip = glanceStripHtml(pickFacts(factMap(kind, d), GLANCE_ORDER[kind], 4))
    app().innerHTML = `
    <div class="page">
      ${navHtml(kind === 'camera' ? 'cameras' : 'lenses', true)}
      <div class="detail">
        <div class="detail-measure">
          <div class="crumbs">${crumbsInner}</div>
          <div class="detail-head">
            <div>
              <div class="detail-tags">
                ${kindTagHtml}
                ${partialNote}
              </div>
              <h1 class="detail-h1">${esc(rec.recommended_name)}</h1>
              <div class="text-muted detail-meta">${esc(metaBits)}</div>
              ${alsoKnownAsHtml(rec)}
            </div>
            ${manualBtn}
          </div>
          ${glanceStrip}
          <div class="detail-grid">
            <div>
              <h6 class="spec-head">Full specification</h6>
              <dl class="spec-dl">${specDlSimpleHtml(specFields)}</dl>
              <p class="text-muted spec-note">${fieldCount} field${fieldCount === 1 ? '' : 's'} recorded. Unrecorded fields are omitted rather than shown empty.</p>
              ${variantsHtml(variants)}
              <p class="text-muted correction-note">Spotted an error? ${correctionLinkHtml}</p>
            </div>
            <aside class="detail-aside">
              ${relatedRailHtml}
              ${browseFromHereTags(kind, d)}
            </aside>
          </div>
        </div>
      </div>
      ${footerHtml()}
    </div>`
  }
  attachNavSearch(app())
}

// ── Browse ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 60
// "Show all (N)" caps its render at this many rows even when N is much
// larger (Manufacturer alone runs to ~1,900) — per-group search (below)
// reaches whatever the cap leaves out, so nothing is unreachable, just not
// dumped into the DOM at once.
const EXPAND_CAP = 200
// Per-group facet search caps its rendered matches too, for the same reason.
const FACET_SEARCH_CAP = 50

const FACET_SEARCH_LABELS: Record<string, string> = {
  manufacturer: 'Search manufacturers',
  body: 'Search body types',
  traits: 'Search traits',
  ltype: 'Search lens types',
  format: 'Search film formats',
  medium: 'Search media',
  mount: 'Search mounts',
}

/** Case/diacritic-insensitive match key for facet search. */
function searchKey(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/**
 * Wires one facet group's search icon + inline input. Filtering is
 * DOM-local: it rebuilds only this group's `data-facet-values` /
 * `data-facet-footer` containers from the FULL `sorted` array closed over
 * here — typing must never trigger renderBrowse's full re-render, or every
 * keystroke would cost a whole-page rebuild and drop input focus. A no-op
 * if the group didn't render search controls (facetGroup only emits them
 * past 10 values — see `searchable`).
 */
function attachFacetSearch(
  root: HTMLElement,
  groupKey: string,
  sorted: [string, number][],
  linkFn: (value: string, count: number) => string,
  labelFn: (value: string) => string,
): void {
  const toggle = root.querySelector<HTMLButtonElement>(`[data-search-toggle="${groupKey}"]`)
  const row = root.querySelector<HTMLElement>(`[data-search-row="${groupKey}"]`)
  const input = row?.querySelector<HTMLInputElement>('input') ?? null
  const valuesEl = root.querySelector<HTMLElement>(`[data-facet-values="${groupKey}"]`)
  const footerEl = root.querySelector<HTMLElement>(`[data-facet-footer="${groupKey}"]`)
  if (!toggle || !row || !input || !valuesEl) return

  // Snapshot of the group's normal (truncated or expanded) markup —
  // restored whenever the query clears, so search state never survives it.
  const defaultValuesHtml = valuesEl.innerHTML
  const defaultFooterHtml = footerEl?.innerHTML ?? ''
  const restore = () => {
    valuesEl.innerHTML = defaultValuesHtml
    if (footerEl) footerEl.innerHTML = defaultFooterHtml
  }

  toggle.addEventListener('click', () => {
    const opening = row.hidden
    row.hidden = !opening
    if (opening) input.focus()
    else { input.value = ''; restore() }
  })

  input.addEventListener('input', () => {
    const q = searchKey(input.value.trim())
    if (!q) { restore(); return }
    const matches = sorted.filter(([v]) => searchKey(labelFn(v)).includes(q))
    const shown = matches.slice(0, FACET_SEARCH_CAP)
    valuesEl.innerHTML = shown.length
      ? shown.map(([v, n]) => linkFn(v, n)).join('')
      : '<p class="text-muted facet-note">No matches</p>'
    if (footerEl) {
      footerEl.innerHTML = matches.length > FACET_SEARCH_CAP
        ? `<p class="text-muted facet-note">Showing ${FACET_SEARCH_CAP} of ${matches.length.toLocaleString('en-US')} matches</p>`
        : ''
    }
  })

  // Escape backs all the way out — clears, restores, and closes the row —
  // rather than just clearing, since a dismissed search is a closed one.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    input.value = ''
    restore()
    row.hidden = true
    toggle.focus()
  })
}

export async function renderBrowse(params: URLSearchParams): Promise<void> {
  app().innerHTML = `<div class="page">${navHtml('browse', true)}<div class="detail-loading text-muted">Loading…</div>${footerHtml()}</div>`
  attachNavSearch(app())
  const catalog = await loadCatalog()

  // Manufacturer directory view
  if (params.get('facet') === 'manufacturer') {
    renderManufacturerDirectory()
    return
  }

  // Legacy `?type=` links keep resolving — mapped once, up front, so
  // filtering, chips and facet links downstream all agree with the modern
  // params instead of the old ones.
  params = mapLegacyParams(params)

  const kind = params.get('kind')
  const body = params.get('body')
  const ltype = params.get('ltype')
  const traits = (params.get('traits') ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  const format = params.get('format')
  const mount = params.get('mount')
  const manufacturer = params.get('manufacturer')
  const medium = params.get('medium')
  const frame = params.get('frame')
  const shape = params.get('shape')
  // A decade is its start year: `?decade=1970` means 1970–1979. Stored as the
  // number rather than a label so the group can sort chronologically without
  // parsing its own labels back out.
  const decadeRaw = params.get('decade')
  const decade = /^\d{4}$/.test(decadeRaw ?? '') ? Number(decadeRaw) : null
  const sort = params.get('sort') === 'year' ? 'year' : 'name'
  const expand = params.get('expand')

  // `focal` is either a preset key or an explicit "min-max" in mm. Presets are
  // the primary control and a custom range the escape hatch, because a
  // free-range control is a zero-result trap here: walking 5mm-wide bands
  // across the M42 lenses, 69 of 99 return nothing under containment. A preset
  // is pre-computed against the real distribution and shows its count before
  // you click, which is the same promise every other facet on this page makes.
  const focalRaw = params.get('focal')
  const focalBand = parseFocalBand(focalRaw)

  // One predicate per facet param. The results list applies every one of
  // them; a facet GROUP's own counts apply every one EXCEPT its own — so
  // selecting a value narrows every OTHER group instead of collapsing the
  // group it came from to just itself (disjunctive counting). `kind` isn't
  // a facet group rendered in the sidebar, so it's never excluded — it
  // always applies, to every group including its own scoping below.
  const predicates: Record<string, ((r: CatalogRecord) => boolean) | null> = {
    kind: kind ? (r) => r.kind === kind : null,
    body: body ? (r) => r.kind === 'camera' && r.type === body : null,
    ltype: ltype ? (r) => r.kind === 'lens' && r.type === ltype : null,
    // AND semantics: a record must hold every selected trait, not just one.
    traits: traits.length ? (r) => traits.every((t) => r.traits.includes(t)) : null,
    format: format ? (r) => r.format === format : null,
    medium: medium ? (r) => r.medium === medium : null,
    mount: mount ? (r) => r.mounts.some((m) => slugify(m) === mount) : null,
    manufacturer: manufacturer ? (r) => slugify(r.manufacturer) === manufacturer : null,
    frame: frame ? (r) => r.kind === 'camera' && r.frame === frame : null,
    shape: shape ? (r) => r.kind === 'camera' && r.shape === shape : null,
    // Applies to both kinds — a lens has an introduction year too. `year` is 0
    // when unrecorded (18,073 of 22,368 records have one), and 0 must not fall
    // into the 0s decade, hence the truthiness guard.
    decade: decade !== null ? (r) => r.year > 0 && r.year >= decade && r.year < decade + 10 : null,
    // CONTAINMENT, not overlap: a lens matches a band only if its whole focal
    // range sits inside it. Measured on the shipped asset, "40–55mm" returns
    // 1,339 lenses under overlap — 676 of them zooms like 28–200mm that
    // technically reach 50mm — against 662 under containment, of which ZERO
    // are zooms. The second set is what someone asking for a 40–55mm lens
    // pictures. There is deliberately no mode toggle: the overlap user ("what
    // can I shoot at 50mm") is rare enough not to be worth a second stateful
    // control on a page that is otherwise entirely links.
    focal: focalBand ? (r) => r.kind === 'lens' && r.focalMin > 0
      && r.focalMin >= focalBand[0] && r.focalMax <= focalBand[1] : null,
  }
  function filterExcept(...exclude: string[]): CatalogRecord[] {
    const active = Object.entries(predicates).filter(([k, p]) => p && !exclude.includes(k)).map(([, p]) => p!)
    return catalog.filter((r) => active.every((p) => p(r)))
  }

  let rows = filterExcept()
  if (sort === 'year') {
    // A historical index: oldest first, unknown/zero years pushed to the
    // end. Array#sort is stable, so ties keep the pipeline's default order.
    rows = [...rows].sort((a, b) => (a.year || Infinity) - (b.year || Infinity))
  }

  const filters: { label: string; param: string; value?: string }[] = []
  if (kind) filters.push({ label: kind === 'camera' ? 'Cameras' : 'Lenses', param: 'kind' })
  if (body) filters.push({ label: BODY_TYPE_LABELS[body as BodyType] ?? body, param: 'body' })
  if (ltype) filters.push({ label: prettyType(ltype), param: 'ltype' })
  for (const t of traits) filters.push({ label: TRAIT_LABELS[t as Trait] ?? t, param: 'traits', value: t })
  if (format) filters.push({ label: format, param: 'format' })
  if (medium) filters.push({ label: medium, param: 'medium' })
  if (mount) filters.push({ label: rows[0]?.mounts.find((m) => slugify(m) === mount) ?? mount, param: 'mount' })
  if (manufacturer) filters.push({ label: rows[0]?.manufacturer ?? manufacturer, param: 'manufacturer' })
  if (frame) filters.push({ label: frame, param: 'frame' })
  if (shape) filters.push({ label: SHAPE_LABELS[shape] ?? shape, param: 'shape' })
  if (decade !== null) filters.push({ label: `${decade}s`, param: 'decade' })
  if (focalBand && focalRaw) {
    const preset = FOCAL_PRESETS.find((p) => p[0] === focalRaw)
    filters.push({ label: preset ? preset[1] : `${focalBand[0]}–${focalBand[1]}mm`, param: 'focal' })
  }

  document.title = filters.length
    ? `${filters.map((f) => f.label).join(' · ')} — Gearbook`
    : 'Browse — Gearbook'

  // `data-facet="param:value"` below is a stable click identity (finding 8)
  // — captured on click, then used by the render that follows to put focus
  // back where the click left it. A chip's identity is the same string its
  // corresponding facet-link would carry (the value being removed), so
  // removing a filter tries to land focus back on that value's toggle.
  const chip = (f: { label: string; param: string; value?: string }) => {
    const next = new URLSearchParams(params)
    next.delete('expand') // a filter change is never momentary — expansion doesn't survive it
    const identityValue = f.value ?? params.get(f.param) ?? ''
    if (f.param === 'traits' && f.value !== undefined) {
      // Remove just this trait — the others stay selected.
      const remaining = traits.filter((t) => t !== f.value)
      if (remaining.length) next.set('traits', remaining.join(','))
      else next.delete('traits')
    } else {
      next.delete(f.param)
    }
    const qs = next.toString()
    // `data-chip`, not `data-facet`: the restore query prefers the sidebar
    // link, and a chip sharing the identity attribute would shadow it — the
    // chip sits in the header, usually far above the preserved scroll.
    return `<a class="chip" data-chip="${esc(`${f.param}:${identityValue}`)}" href="#/browse${qs ? `?${qs}` : ''}">${esc(f.label)} ✕</a>`
  }

  const facetLink = (param: string, value: string, label: string, count: number) => {
    const next = new URLSearchParams(params)
    next.delete('expand')
    next.set(param, value)
    return `<a class="facet-link${params.get(param) === value ? ' is-active' : ''}" data-facet="${esc(`${param}:${value}`)}" href="#/browse?${next.toString()}">${esc(label)} <span class="text-muted">${count.toLocaleString('en-US')}</span></a>`
  }

  // Traits toggle rather than replace: clicking an unselected trait adds it
  // to the AND set, clicking a selected one removes it, everything else on
  // the URL is untouched.
  const traitLink = (value: string, count: number) => {
    const active = traits.includes(value)
    const next = new URLSearchParams(params)
    next.delete('expand')
    const nextTraits = active ? traits.filter((t) => t !== value) : [...traits, value]
    if (nextTraits.length) next.set('traits', nextTraits.join(','))
    else next.delete('traits')
    const label = TRAIT_LABELS[value as Trait] ?? value
    return `<a class="facet-link${active ? ' is-active' : ''}" data-facet="${esc(`traits:${value}`)}" href="#/browse?${next.toString()}">${esc(label)} <span class="text-muted">${count.toLocaleString('en-US')}</span></a>`
  }

  const countBy = (fn: (r: CatalogRecord) => string | string[], source: CatalogRecord[]) => {
    const m = new Map<string, number>()
    for (const r of source) {
      const v = fn(r)
      for (const x of Array.isArray(v) ? v : [v]) {
        if (x) m.set(x, (m.get(x) ?? 0) + 1)
      }
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }

  // Top-10 + "Show all (N)" per group, driven by `expand=<groupKey>` — one
  // group at a time. An active value that fell outside the top 10 is folded
  // back in: a selected filter must never disappear from its own group.
  // Expansion is momentary — chip/facetLink/traitLink above all drop
  // `expand`, so picking any other filter collapses it back.
  const expandLink = (groupKey: string, total: number) => {
    const next = new URLSearchParams(params)
    next.set('expand', groupKey)
    return `<a class="facet-link facet-more" href="#/browse?${next.toString()}">Show all (${total.toLocaleString('en-US')})</a>`
  }
  const collapseLink = () => {
    const next = new URLSearchParams(params)
    next.delete('expand')
    const qs = next.toString()
    return `<a class="facet-link facet-more" href="#/browse${qs ? `?${qs}` : ''}">Show fewer</a>`
  }
  // Groups whose vocabulary is CLOSED and small render in full, never
  // truncated. The top-10 window exists for open sets that grow without bound
  // — manufacturer (1,938), frame size (210), mount (83), format (53) — where
  // showing everything is genuinely unusable. Applying it to a fixed 15-value
  // list buys nothing and silently hides members whenever the counts reshuffle:
  // adding the `compact` trait in v5.0.0 (5,793 records, straight to rank 1)
  // pushed every other trait down one slot, and `panoramic` fell from rank 10
  // to rank 11 — off the visible list. Nothing was wrong with the data; the
  // Horizont still carried the trait. The window had simply moved, and a
  // filter you cannot see is a filter that does not exist.
  // `decade` is here for a second reason as well as its size: truncate's tail
  // re-sorts by count, which would scramble a time axis into frequency order
  // (1950s, 1960s, 1970s, 2000s, 1990s…). Bypassing it preserves the
  // chronological order the group builds, and keeps the sparse early decades —
  // one 1840s camera, two 1850s — reachable instead of buried, which in a
  // historical index is the most interesting end of the axis.
  const CLOSED_VOCAB_GROUPS = new Set(['traits', 'body', 'medium', 'ltype', 'shape', 'decade'])
  const truncate = (
    groupKey: string, sorted: [string, number][], isActive: (value: string) => boolean,
  ): { entries: [string, number][]; lead: string; footer: string } => {
    if (CLOSED_VOCAB_GROUPS.has(groupKey)) return { entries: sorted, lead: '', footer: '' }
    if (sorted.length <= 10) return { entries: sorted, lead: '', footer: '' }
    // An expanded group can run to thousands of rows — the collapse control
    // renders at both ends so neither direction of regret needs a scroll.
    // Rendering itself is capped at EXPAND_CAP; per-group search (above)
    // reaches whatever the cap leaves out, so nothing past it is
    // unreachable, just not dumped into the DOM at once.
    if (expand === groupKey) {
      if (sorted.length <= EXPAND_CAP) return { entries: sorted, lead: collapseLink(), footer: collapseLink() }
      const capped = sorted.slice(0, EXPAND_CAP)
      const kept = new Set(capped.map(([v]) => v))
      const missingActive = sorted.filter(([v]) => isActive(v) && !kept.has(v))
      const entries = [...capped, ...missingActive].sort((a, b) => b[1] - a[1])
      const note = `<p class="text-muted facet-note">Showing ${EXPAND_CAP.toLocaleString('en-US')} of ${sorted.length.toLocaleString('en-US')} — use the group's search to find the rest</p>`
      return { entries, lead: collapseLink(), footer: `${note}${collapseLink()}` }
    }
    const top = sorted.slice(0, 10)
    const kept = new Set(top.map(([v]) => v))
    const missingActive = sorted.filter(([v]) => isActive(v) && !kept.has(v))
    const entries = [...top, ...missingActive].sort((a, b) => b[1] - a[1])
    return { entries, lead: '', footer: expandLink(groupKey, sorted.length) }
  }

  // Body type / Traits / Medium are camera-only axes; Lens type is
  // lens-only. Scoping the source rows (not just hiding the rendered group)
  // keeps a camera body_type value from ever showing up as a "lens type" —
  // and, combined with `kind` always being one of the active predicates,
  // means a `kind` filter empties the wrong-kind groups without a separate
  // `kind === 'lens' ? '' : …` guard at every call site.
  const mfrBase = filterExcept('manufacturer')
  const bodyBase = filterExcept('body').filter((r) => r.kind === 'camera')
  const traitsBase = filterExcept('traits').filter((r) => r.kind === 'camera')
  const ltypeBase = filterExcept('ltype').filter((r) => r.kind === 'lens')
  const formatBase = filterExcept('format')
  const mediumBase = filterExcept('medium').filter((r) => r.kind === 'camera')
  const mountBase = filterExcept('mount')
  const frameBase = filterExcept('frame').filter((r) => r.kind === 'camera')
  const shapeBase = filterExcept('shape').filter((r) => r.kind === 'camera')
  const focalBase = filterExcept('focal').filter((r) => r.kind === 'lens')
  const decadeBase = filterExcept('decade')

  const mfrSorted = countBy((r) => r.manufacturer, mfrBase)
  const mfrTrunc = truncate('manufacturer', mfrSorted, (v) => manufacturer !== null && slugify(v) === manufacturer)
  const mfrFacet = mfrTrunc.lead + mfrTrunc.entries.map(([v, n]) => facetLink('manufacturer', slugify(v), v, n)).join('')
  // Kept outside the group's swappable search-results container (see
  // facetGroup's `persistentFooter`) — the directory link is a stable exit,
  // not part of what a live search query should hide.
  const mfrDirectoryLink = '<a class="facet-link facet-directory" href="#/browse?facet=manufacturer">All manufacturers →</a>'

  const bodySorted = countBy((r) => r.type, bodyBase)
  const bodyTrunc = truncate('body', bodySorted, (v) => v === body)
  const bodyFacet = bodyTrunc.lead + bodyTrunc.entries.map(([v, n]) => facetLink('body', v, BODY_TYPE_LABELS[v as BodyType] ?? v, n)).join('')

  // Traits is multi-valued with AND semantics, so a group-wide countBy over
  // one base isn't enough — per the finding, the count for candidate trait T
  // is "rows matching all other facets AND all currently selected traits AND
  // T" (adding T narrows to N). A selected trait shows the AND-set's actual
  // size, since adding it back to itself is a no-op.
  const traitsSelected = traits.length
    ? traitsBase.filter((r) => traits.every((t) => r.traits.includes(t)))
    : traitsBase
  const traitValues = new Set<string>()
  for (const r of traitsBase) for (const t of r.traits) traitValues.add(t)
  const traitsSorted: [string, number][] = [...traitValues]
    .map((t): [string, number] => [
      t,
      traits.includes(t) ? traitsSelected.length : traitsSelected.filter((r) => r.traits.includes(t)).length,
    ])
    .filter(([v, n]) => n > 0 || traits.includes(v))
    .sort((a, b) => b[1] - a[1])
  const traitsTrunc = truncate('traits', traitsSorted, (v) => traits.includes(v))
  const traitsFacet = traitsTrunc.lead + traitsTrunc.entries.map(([v, n]) => traitLink(v, n)).join('')

  const ltypeSorted = countBy((r) => r.type, ltypeBase)
  const ltypeTrunc = truncate('ltype', ltypeSorted, (v) => v === ltype)
  const ltypeFacet = ltypeTrunc.lead + ltypeTrunc.entries.map(([v, n]) => facetLink('ltype', v, prettyType(v), n)).join('')

  const formatSorted = countBy((r) => r.format, formatBase)
  const formatTrunc = truncate('format', formatSorted, (v) => v === format)
  const formatFacet = formatTrunc.lead + formatTrunc.entries.map(([v, n]) => facetLink('format', v, v, n)).join('')

  const mediumSorted = countBy((r) => r.medium, mediumBase)
  const mediumTrunc = truncate('medium', mediumSorted, (v) => v === medium)
  const mediumFacet = mediumTrunc.lead + mediumTrunc.entries.map(([v, n]) => facetLink('medium', v, cap(v), n)).join('')

  const mountSorted = countBy((r) => r.mounts, mountBase)
  const mountTrunc = truncate('mount', mountSorted, (v) => mount !== null && slugify(v) === mount)
  const mountFacet = mountTrunc.lead + mountTrunc.entries.map(([v, n]) => facetLink('mount', slugify(v), v, n)).join('')

  // Frame size, verbatim. 210 distinct values sounds unusable but the top 10
  // cover 80.5% of the 13,249 cameras that have one and the whole tail below
  // rank 30 is 136 values over 179 records — exactly the shape the existing
  // top-10 + "Show all" truncation was built for. This is the facet that
  // answers "find me 6×9": it is a single string, 1,195 records, rank 3.
  const frameSorted = countBy((r) => r.frame, frameBase)
  const frameTrunc = truncate('frame', frameSorted, (v) => v === frame)
  const frameFacet = frameTrunc.lead + frameTrunc.entries.map(([v, n]) => facetLink('frame', v, v, n)).join('')

  // Shape, derived. This is the facet that answers "find me squares", which
  // the one above structurally cannot: square frames are 2,396 cameras spread
  // over 37 distinct strings in three units, so they can only ever appear as
  // 37 separate low-count rows there. Sorted by the bucket order rather than
  // by count — a ratio scale reads oddly shuffled into frequency order.
  const SHAPE_ORDER = ['square', '5:4', '4:3', '3:2', 'wide', 'pano']
  const shapeCounts = new Map(countBy((r) => r.shape, shapeBase))
  const shapeFacet = SHAPE_ORDER
    .filter((v) => (shapeCounts.get(v) ?? 0) > 0 || v === shape)
    .map((v) => facetLink('shape', v, SHAPE_LABELS[v] ?? v, shapeCounts.get(v) ?? 0)).join('')

  // Decade of introduction. Ordered NEWEST FIRST rather than by count: a time
  // axis shuffled into frequency order reads as noise, and the recent end is
  // where most people start. Sparse early decades (one 1840s camera, two
  // 1850s) still appear — this is a historical index and a lone 1840s record
  // is the most interesting row in the group, not a rounding error.
  const decadeCounts = new Map<number, number>()
  for (const r of decadeBase) {
    if (r.year > 0) { const d = Math.floor(r.year / 10) * 10; decadeCounts.set(d, (decadeCounts.get(d) ?? 0) + 1) }
  }
  const decadeSorted = [...decadeCounts.entries()]
    .filter(([d, n]) => n > 0 || d === decade)
    .sort((a, b) => b[0] - a[0])
  const decadeTrunc = truncate('decade', decadeSorted.map(([d, n]): [string, number] => [String(d), n]), (v) => Number(v) === decade)
  const decadeFacet = decadeTrunc.lead
    + decadeTrunc.entries.map(([v, n]) => facetLink('decade', v, `${v}s`, n)).join('')

  // Focal length: presets, counted the same way every other facet is, so the
  // number is visible before the click. `focalBase` already has every OTHER
  // filter applied, so these counts respond to the mount you picked.
  const focalFacet = FOCAL_PRESETS.map(([key, label, lo, hi]) => {
    const n = focalBase.filter((r) => r.focalMin > 0 && r.focalMin >= lo && r.focalMax <= hi).length
    return facetLink('focal', key, label, n)
  }).join('')
  // The escape hatch for a specific band. GET so it stays a plain link-shaped
  // navigation like everything else, and it carries the other active params
  // forward as hidden inputs rather than rebuilding them.
  const focalCustom = `
    <form class="facet-custom" data-focal-custom>
      ${[...params].filter(([k]) => k !== 'focal' && k !== 'expand')
        .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')}
      <label class="facet-custom-label">Custom range (mm)</label>
      <span class="facet-custom-row">
        <input type="number" name="fmin" min="0" step="1" placeholder="min" value="${esc(focalRaw && /^\d/.test(focalRaw) ? focalRaw.split('-')[0] : '')}" aria-label="Minimum focal length in mm">
        <span aria-hidden="true">–</span>
        <input type="number" name="fmax" min="0" step="1" placeholder="max" value="${esc(focalRaw && /^\d/.test(focalRaw) ? (focalRaw.split('-')[1] ?? '') : '')}" aria-label="Maximum focal length in mm">
        <button type="submit">Apply</button>
      </span>
      <span class="facet-custom-count text-muted" data-focal-count aria-live="polite"></span>
    </form>`

  // 'Name' is the pipeline's default order (no param); 'Year' is a view
  // preference, so — unlike a facet pick — it survives on `params` untouched
  // (expand included) rather than being explicitly carried forward.
  const sortLink = (value: 'name' | 'year', label: string) => {
    const next = new URLSearchParams(params)
    if (value === 'year') next.set('sort', 'year')
    else next.delete('sort')
    return `<a class="sort-link${sort === value ? ' is-active' : ''}" data-facet="${esc(`sort:${value}`)}" href="#/browse?${next.toString()}">${label}</a>`
  }
  const sortControl = `<div class="sort-control"><span class="text-muted sort-control-label">Sort</span>${sortLink('name', 'Name')}${sortLink('year', 'Year')}</div>`

  // Cameras vs Lenses is a SECTION choice, not another filter — it decides
  // which questions the rest of the sidebar can even ask, so it sits above the
  // grid as a segmented control rather than becoming a tenth facet group.
  // Switching kind drops every axis that belongs to the other kind; carrying
  // `body=slr` into a lens view would leave a chip nothing could satisfy.
  const CAMERA_ONLY = ['body', 'traits', 'format', 'medium', 'frame', 'shape']
  const LENS_ONLY = ['ltype', 'focal']
  const kindLink = (value: '' | 'camera' | 'lens', label: string) => {
    const next = new URLSearchParams(params)
    next.delete('expand')
    for (const p of [...CAMERA_ONLY, ...LENS_ONLY]) next.delete(p)
    if (value) next.set('kind', value); else next.delete('kind')
    const active = (kind ?? '') === value
    const qs = next.toString()
    const n = value ? catalog.filter((r) => r.kind === value).length : catalog.length
    return `<a class="kind-link${active ? ' is-active' : ''}" data-facet="${esc(`kind:${value}`)}"${active ? ' aria-current="true"' : ''} href="#/browse${qs ? `?${qs}` : ''}">${esc(label)} <span class="text-muted">${n.toLocaleString('en-US')}</span></a>`
  }
  const kindControl = `<div class="kind-control" role="group" aria-label="Cameras or lenses">${kindLink('', 'Everything')}${kindLink('camera', 'Cameras')}${kindLink('lens', 'Lenses')}</div>`
  // With no kind chosen the sidebar shows everything, as it always has — the
  // control is an affordance, not a gate.
  const showCameraFacets = kind !== 'lens'
  const showLensFacets = kind !== 'camera'

  // Finding 2a: at phone width, ~70 facet values ahead of the first result
  // is a wall — render each group as a native <details> accordion instead.
  // Decided at render time (not persisted): a group holding an active
  // filter value opens by default so that context stays visible even though
  // the rest re-collapse on the next render.
  const isMobile = window.matchMedia('(max-width: 760px)').matches

  const shown = rows.slice(0, PAGE_SIZE)
  const listRows = shown.map((r) => browseRowHtml(r)).join('')
  // Zero results used to leave chips as the only way out, because every
  // facet group counts to zero too — disjunctive counting above already
  // fixes most of that, but a direct exit still belongs here. `kind` is the
  // one facet that isn't itself a sidebar group, so it's the one worth
  // preserving (Cameras vs. Lenses is closer to a section choice than a
  // filter).
  const emptyNote = `<p class="text-muted empty-note">Nothing matches this combination.
    <a class="empty-clear" href="#/browse${kind ? `?kind=${kind}` : ''}">Clear all filters</a></p>`

  app().innerHTML = `
  <div class="page">
    <a class="skip-link" href="#browse-list">Skip to results</a>
    ${navHtml('browse', true)}
    <div class="browse">
      <div class="browse-head">
        <h2>Browse</h2>
        <div class="chips">${filters.map(chip).join('')}</div>
        <span class="text-muted browse-count">${rows.length.toLocaleString('en-US')} records</span>
        ${sortControl}
      </div>
      ${kindControl}
      <div class="browse-grid">
        <aside class="facet-col">
          ${facetGroup('Manufacturer', mfrFacet, mfrTrunc.footer, { groupKey: 'manufacturer', active: manufacturer !== null, mobile: isMobile, searchable: mfrSorted.length > 10, persistentFooter: mfrDirectoryLink })}
          ${showCameraFacets ? facetGroup('Body type', bodyFacet, bodyTrunc.footer, { groupKey: 'body', active: body !== null, mobile: isMobile, searchable: bodySorted.length > 10 }) : ''}
          ${showCameraFacets ? facetGroup('Traits', traitsFacet, traitsTrunc.footer, { groupKey: 'traits', active: traits.length > 0, mobile: isMobile, searchable: traitsSorted.length > 10 }) : ''}
          ${showLensFacets ? facetGroup('Lens type', ltypeFacet, ltypeTrunc.footer, { groupKey: 'ltype', active: ltype !== null, mobile: isMobile, searchable: ltypeSorted.length > 10 }) : ''}
          ${showCameraFacets ? facetGroup('Film format', formatFacet, formatTrunc.footer, { groupKey: 'format', active: format !== null, mobile: isMobile, searchable: formatSorted.length > 10 }) : ''}
          ${showCameraFacets ? facetGroup('Medium', mediumFacet, mediumTrunc.footer, { groupKey: 'medium', active: medium !== null, mobile: isMobile, searchable: mediumSorted.length > 10 }) : ''}
          ${facetGroup('Mount', mountFacet, mountTrunc.footer, { groupKey: 'mount', active: mount !== null, mobile: isMobile, searchable: mountSorted.length > 10 })}
          ${showCameraFacets ? facetGroup('Frame size', frameFacet, frameTrunc.footer, { groupKey: 'frame', active: frame !== null, mobile: isMobile, searchable: frameSorted.length > 10 }) : ''}
          ${showCameraFacets ? facetGroup('Frame shape', shapeFacet, '', { groupKey: 'shape', active: shape !== null, mobile: isMobile }) : ''}
          ${showLensFacets ? facetGroup('Focal length', focalFacet, '', { groupKey: 'focal', active: focalBand !== null, mobile: isMobile, persistentFooter: focalCustom }) : ''}
          ${facetGroup('Decade', decadeFacet, decadeTrunc.footer, { groupKey: 'decade', active: decade !== null, mobile: isMobile })}
        </aside>
        <div class="browse-list" id="browse-list" tabindex="-1">${listRows || emptyNote}
          ${rows.length > PAGE_SIZE ? `<button class="btn btn-secondary load-more" id="load-more">Show more (${(rows.length - PAGE_SIZE).toLocaleString('en-US')} remaining)</button>` : ''}
        </div>
      </div>
    </div>
    ${footerHtml()}
  </div>`
  attachNavSearch(app())

  // Per-group facet search: DOM-local wiring over the FULL `*Sorted` arrays
  // already computed above — a no-op for any group that rendered 10 or
  // fewer values (facetGroup omitted its search controls, so the
  // querySelectors inside just find nothing).
  attachFacetSearch(app(), 'manufacturer', mfrSorted, (v, n) => facetLink('manufacturer', slugify(v), v, n), (v) => v)
  attachFacetSearch(app(), 'body', bodySorted, (v, n) => facetLink('body', v, BODY_TYPE_LABELS[v as BodyType] ?? v, n), (v) => BODY_TYPE_LABELS[v as BodyType] ?? v)
  attachFacetSearch(app(), 'traits', traitsSorted, (v, n) => traitLink(v, n), (v) => TRAIT_LABELS[v as Trait] ?? v)
  attachFacetSearch(app(), 'ltype', ltypeSorted, (v, n) => facetLink('ltype', v, prettyType(v), n), (v) => prettyType(v))
  attachFacetSearch(app(), 'format', formatSorted, (v, n) => facetLink('format', v, v, n), (v) => v)
  attachFacetSearch(app(), 'medium', mediumSorted, (v, n) => facetLink('medium', v, cap(v), n), (v) => cap(v))
  attachFacetSearch(app(), 'mount', mountSorted, (v, n) => facetLink('mount', slugify(v), v, n), (v) => v)
  attachFacetSearch(app(), 'frame', frameSorted, (v, n) => facetLink('frame', v, v, n), (v) => v)

  // The custom focal range. A native GET submit cannot produce a hash route,
  // so the form is intercepted; the live count exists because this is the one
  // control on the page that can be steered into an empty result — 69 of 99
  // 5mm-wide bands over the M42 lenses match nothing under containment — and
  // every other facet promises you a count before you commit. Submitting an
  // empty band is blocked rather than navigated, so the promise still holds.
  const customForm = app().querySelector<HTMLFormElement>('[data-focal-custom]')
  if (customForm) {
    const countEl = customForm.querySelector<HTMLElement>('[data-focal-count]')!
    const submitEl = customForm.querySelector<HTMLButtonElement>('button[type=submit]')!
    const readBand = (): [number, number] | null => {
      const fd = new FormData(customForm)
      const lo = parseFloat(String(fd.get('fmin') ?? '')), hi = parseFloat(String(fd.get('fmax') ?? ''))
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) return null
      return [lo, hi]
    }
    const update = () => {
      const band = readBand()
      if (!band) { countEl.textContent = ''; submitEl.disabled = false; return }
      const n = focalBase.filter((r) => r.focalMin > 0 && r.focalMin >= band[0] && r.focalMax <= band[1]).length
      countEl.textContent = n === 1 ? '1 lens matches' : `${n.toLocaleString('en-US')} lenses match`
      submitEl.disabled = n === 0
    }
    customForm.addEventListener('input', update)
    customForm.addEventListener('submit', (e) => {
      e.preventDefault()
      const band = readBand()
      if (!band) return
      const next = new URLSearchParams()
      for (const [k, v] of new FormData(customForm)) {
        if (k === 'fmin' || k === 'fmax' || typeof v !== 'string' || !v) continue
        next.set(k, v)
      }
      next.set('focal', `${band[0]}-${band[1]}`)
      location.hash = `#/browse?${next.toString()}`
    })
    update()
  }

  let offset = PAGE_SIZE
  document.getElementById('load-more')?.addEventListener('click', function grow() {
    const btn = document.getElementById('load-more')!
    const more = rows.slice(offset, offset + PAGE_SIZE).map((r) => browseRowHtml(r)).join('')
    btn.insertAdjacentHTML('beforebegin', more)
    offset += PAGE_SIZE
    if (offset >= rows.length) btn.remove()
    else btn.textContent = `Show more (${(rows.length - offset).toLocaleString('en-US')} remaining)`
  })

  // Finding 2b: manually managed so the router (hash-based) never sees
  // `#browse-list` as a route — a real anchor jump here would set
  // location.hash to a string parseRoute doesn't recognize and land on
  // `landing` instead of the results.
  app().querySelector<HTMLAnchorElement>('.skip-link')?.addEventListener('click', (e) => {
    e.preventDefault()
    document.getElementById('browse-list')?.focus()
  })

  // Finding 8: capture the clicked identity + scroll position before the
  // browser's default hash navigation runs (delegated on `.browse`, which
  // is discarded — and its listener with it — on the next render, so this
  // never double-attaches).
  app().querySelector<HTMLElement>('.browse')?.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-facet], [data-chip]')
    if (target) pendingRestore = { facet: (target.dataset.facet ?? target.dataset.chip)!, scrollY: window.scrollY }
  })

  if (pendingRestore) {
    const { facet, scrollY } = pendingRestore
    pendingRestore = null
    // main.ts's route() calls `window.scrollTo(0, 0)` synchronously right
    // after this render's promise settles (there is no `await` between
    // them) — a macrotask runs after that microtask-chained call, which is
    // what lets this restore win instead of being immediately undone.
    setTimeout(() => {
      window.scrollTo(0, scrollY)
      restoreFacetFocus(facet)
    }, 0)
  }

  function renderManufacturerDirectory(): void {
    const f = getFacets()
    document.title = 'Manufacturers — Gearbook'
    const items = (f?.manufacturers ?? [])
      .map(([name, count]) => `<a class="gb-related" href="#/browse?manufacturer=${encodeURIComponent(slugify(name))}"><span>${esc(name)}</span><span class="text-muted">${count.toLocaleString('en-US')} →</span></a>`)
      .join('')
    app().innerHTML = `
    <div class="page">
      ${navHtml('browse', true)}
      <div class="browse">
        <div class="browse-head"><h2>All manufacturers</h2><span class="text-muted browse-count">${(f?.manufacturers.length ?? 0).toLocaleString('en-US')} makes</span></div>
        <div class="mfr-grid">${items}</div>
      </div>
      ${footerHtml()}
    </div>`
    attachNavSearch(app())
  }
}

interface FacetGroupOpts {
  /** URL param this group filters on — also the `data-facet-group` used by
   *  restoreFacetFocus's group-heading fallback (finding 8). */
  groupKey?: string
  /** Group holds a currently-selected value — keeps a mobile <details> open
   *  across re-renders instead of collapsing away the active context. */
  active?: boolean
  /** Render as a native <details>/<summary> accordion (finding 2a). */
  mobile?: boolean
  /** Group's full value list exceeds 10 — render the search icon + inline
   *  input (item G-1), wired up separately by `attachFacetSearch`. */
  searchable?: boolean
  /** Footer markup that survives a live search query untouched — the
   *  Manufacturer group's "All manufacturers →" directory link is a stable
   *  exit, not part of what a search result set should hide. Rendered
   *  outside the `data-facet-footer` container `attachFacetSearch` rebuilds. */
  persistentFooter?: string
}

function facetGroup(title: string, linksHtml: string, footer = '', opts: FacetGroupOpts = {}): string {
  if (!linksHtml) return ''
  const { groupKey = '', active = false, mobile = false, searchable = false, persistentFooter = '' } = opts
  const groupAttr = groupKey ? ` data-facet-group="${esc(groupKey)}"` : ''
  const searchLabel = FACET_SEARCH_LABELS[groupKey] ?? `Search ${title.toLowerCase()}`
  const searchToggle = searchable
    ? `<button type="button" class="facet-search-toggle" data-search-toggle="${esc(groupKey)}" aria-label="${esc(searchLabel)}">${SEARCH_ICON}</button>`
    : ''
  const searchRow = searchable
    ? `<div class="facet-search-row" data-search-row="${esc(groupKey)}" hidden><input type="text" class="facet-search-input" data-search-input="${esc(groupKey)}" aria-label="${esc(searchLabel)}" placeholder="${esc(searchLabel)}…" autocomplete="off"></div>`
    : ''
  const values = `<div class="facet-values" data-facet-values="${esc(groupKey)}">${linksHtml}</div>`
  const footerWrap = `<div class="facet-footer" data-facet-footer="${esc(groupKey)}">${footer}</div>${persistentFooter}`
  if (mobile) {
    // The toggle lives after </summary>, not inside it — a button inside
    // <summary> also toggles the <details> element on click, and keeping
    // the control out of the summary in the first place is less fragile
    // than stopping that propagation.
    return `<details class="facet-group"${groupAttr}${active ? ' open' : ''}><summary>${esc(title)}</summary>${searchToggle}${searchRow}${values}${footerWrap}</details>`
  }
  // tabindex so restoreFacetFocus can land here when the exact clicked
  // element (e.g. a removed chip) no longer exists after the re-render.
  return `<div class="facet-group"${groupAttr}><div class="facet-group-head"><h6 tabindex="-1">${esc(title)}</h6>${searchToggle}</div>${searchRow}${values}${footerWrap}</div>`
}

/**
 * Finding 8's landing spot: the element carrying `facet` ("param:value") if
 * it still exists post-render, else the heading of the group it belonged
 * to, else the results container. `facet` is always one of our own
 * `data-facet` values (slugs, enum keys, or the fixed 'kind'/'sort' params)
 * — never arbitrary text — so it's safe to drop straight into an attribute
 * selector.
 */
function restoreFacetFocus(facet: string): void {
  const exact = app().querySelector<HTMLElement>(`[data-facet="${facet}"]`)
  if (exact) {
    exact.focus({ preventScroll: true })
    return
  }
  const [groupKey] = facet.split(':')
  const heading = app().querySelector<HTMLElement>(`[data-facet-group="${groupKey}"] h6, [data-facet-group="${groupKey}"] summary`)
  if (heading) {
    heading.focus({ preventScroll: true })
    return
  }
  document.getElementById('browse-list')?.focus({ preventScroll: true })
}

function browseRowHtml(r: CatalogRecord): string {
  return `
  <a class="gb-row gb-hit" href="${recordHref(r)}">
    <span class="tag ${r.kind === 'camera' ? 'tag-neutral' : 'tag-outline'}">${r.kind === 'camera' ? 'CAMERA' : 'LENS'}</span>
    <span class="gb-hit-main">
      <span class="gb-hit-title"><strong>${esc(r.name)}</strong>${r.manufacturer ? `<span class="text-muted gb-hit-mfr">${esc(r.manufacturer)}</span>` : ''}</span>
      ${r.line ? `<span class="text-muted gb-hit-line">${esc(r.line)}</span>` : ''}
    </span>
    ${r.year ? `<span class="text-muted gb-hit-year">${r.year}</span>` : ''}
  </a>`
}
