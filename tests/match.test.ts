// Batch-matcher acceptance suite — runs against the REAL published asset,
// like engine.test.ts. Pins the confidence-gate behaviors that keep wrong
// links out: exact/variant auto-links, typo tolerance, reissue/generation
// qualifier conflicts, subvariant specificity, the lens family rule, and
// transposed-generation refusal.

import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalogFromJsonl, type MatchCatalog } from '../src/engine/gearbook'
import { matchOne, AUTO } from '../src/engine/match'

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'gearbook')

let catalog: MatchCatalog

beforeAll(() => {
  catalog = catalogFromJsonl({
    camerasJsonl: readFileSync(join(dataDir, 'cameras.jsonl'), 'utf8'),
    lensesJsonl: readFileSync(join(dataDir, 'lenses.jsonl'), 'utf8'),
    aliasesJsonl: readFileSync(join(dataDir, 'aliases.jsonl'), 'utf8'),
  })
})

describe('auto-links (exact and variant-bridged)', () => {
  const cases: [string, 'camera' | 'lens', string][] = [
    ['Canon AE-1 Program', 'camera', 'Canon AE-1 Program'],
    ['Pentax Spotmatic F', 'camera', 'Pentax Spotmatic F'],
    ['Canon G-III QL17', 'camera', 'Canon Canonet G-III QL17'],
    ['Yashica Mat-124G', 'camera', 'Yashica Yashica-Mat 124 G'],
    ['Zeiss Ikon Super Ikonta 532/16', 'camera', 'Super Ikonta 532/16'],
    // Lens titles ship TIGHT ("50mm f/1.4") as of v4.2.0: the forge's
    // normNameSpacing folds the sources' loose "50 mm f/ 1.4" into standard
    // photographic usage. These cases still earn their keep — the QUERY side is
    // unchanged, so they prove a spaced-or-tight query still bridges to the
    // tight title rather than losing the match to the respacing.
    ['Helios 44-M 58mm f/2', 'lens', 'Helios-44M 58mm f/2'],
    ['Asahi Super-Takumar 50mm f/1.4', 'lens', 'Asahi Super-Takumar 50mm f/1.4'],
    ['Canon FD 50mm f/1.4 S.S.C.', 'lens', 'Canon FD 50mm f/1.4 S.S.C.'],
  ]
  for (const [query, kind, expected] of cases) {
    it(`${query} → ${expected}`, () => {
      const r = matchOne(query, catalog, kind)
      expect(r.decision).toBe('auto')
      expect(r.best?.entry.title).toBe(expected)
    })
  }
})

describe('cross-market names', () => {
  it('Olympus Stylus Epic → the mju-II record', () => {
    const r = matchOne('Olympus Stylus Epic', catalog, 'camera')
    expect(r.decision).toBe('auto')
    // US-first: the surviving record of this merged pair carries the American
    // name. "Mju-II" is still an alias of it, which is what makes the match.
    expect(r.best?.entry.title).toBe('Olympus Infinity Stylus Epic')
  })

  // A seller titles one camera with every market's name at once. The catalogue
  // holds one record per market, so the combined string overlaps each of them
  // weakly and matched none — measured at 0.09 against a record that matches
  // one of its own parts outright. Recovered 275 of 426 no-matches on the eBay
  // popularity corpus (63.2% → 87.0% reachable).
  it('a multi-market seller title still reaches a record', () => {
    const r = matchOne('Canon EOS Rebel T3 1100D Kiss X50', catalog, 'camera')
    expect(r.decision).not.toBe('no-match')
  })

  it('a split match never auto-links — the part is not the whole title', () => {
    const r = matchOne('Canon EOS Rebel T3 1100D Kiss X50', catalog, 'camera')
    expect(r.decision).toBe('review')
  })

  it('the split fallback cannot disturb a query that already matched whole', () => {
    const r = matchOne('Nikon F3', catalog, 'camera')
    expect(r.decision).toBe('auto')
    expect(r.best?.entry.title).toBe('Nikon F3')
  })

  // Sony's α IS "alpha", exactly as Olympus's µ is "mju". The non-ascii strip
  // turned "α77" into a bare "77", so it could never meet a seller's
  // "Alpha A77" — measured at 0.36, under the review gate, on 25 records.
  it('Sony Alpha A77 reaches the α77 record', () => {
    const r = matchOne('Sony Alpha A77', catalog, 'camera')
    expect(r.decision).not.toBe('no-match')
  })

  // A seller appends the category; a catalogue name does not carry it. "Canon
  // P rangefinder" scored 0.09 against a record literally called "Canon P".
  it('a seller category descriptor does not hide the record', () => {
    for (const q of ['Canon P rangefinder', 'Zorki 4 rangefinder', 'Zenit-E 35mm SLR']) {
      expect(matchOne(q, catalog, 'camera').decision, q).not.toBe('no-match')
    }
  })

  // The strip removes exactly the words qualConflict reads, so the guard is
  // re-applied against the ORIGINAL query. An RF query must not land on an SLR.
  it('stripping descriptors does not disarm the RF/SLR guard', () => {
    const r = matchOne('Canon P rangefinder', catalog, 'camera')
    expect(r.best?.entry.title ?? '').not.toMatch(/\bSLR\b/i)
  })
})

describe('typo tolerance', () => {
  it('Nikkon F3 → Nikon F3, auto', () => {
    const r = matchOne('Nikkon F3', catalog, 'camera')
    expect(r.decision).toBe('auto')
    expect(r.best?.entry.title).toBe('Nikon F3')
  })
})

describe('lens family rule', () => {
  it('Nikon 50mm f/1.4 (no line name) → a Nikkor 50/1.4, auto', () => {
    const r = matchOne('Nikon 50mm f/1.4', catalog, 'lens')
    expect(r.decision).toBe('auto')
    expect(r.best?.entry.title).toMatch(/Nikkor 50mm f\/1\.4/)
  })
})

describe('generation/reissue qualifier conflicts', () => {
  it('vintage Trioplan 100/2.8 never links the 2015 reissue', () => {
    const r = matchOne('Meyer-Optik Görlitz Trioplan 100mm f/2.8', catalog, 'lens')
    expect(r.decision).toBe('auto')
    expect(r.best?.entry.title).not.toMatch(/reissue/i)
    // any reissue-titled candidate must be capped out of the confidence bands
    for (const c of r.scored) {
      if (/reissue/i.test(c.entry.title)) expect(c.s).toBeLessThan(0.45)
    }
  })

  it('Canonet QL17 never auto-links the New Canonet', () => {
    const r = matchOne('Canonet QL17', catalog, 'camera')
    expect(r.best?.entry.title).not.toMatch(/New Canonet/)
    for (const c of r.scored) {
      if (/New Canonet/.test(c.entry.title)) expect(c.s).toBeLessThan(AUTO)
    }
  })
})

describe('refusals', () => {
  it('transposed generation/type numerals never auto-link (Rolleicord IV Type 2 has no record)', () => {
    const r = matchOne('Rolleicord IV Type 2', catalog, 'camera')
    expect(r.decision).not.toBe('auto')
  })

  it('gibberish → no-match', () => {
    const r = matchOne('zzqx wvut 9917', catalog, 'camera')
    expect(r.decision).toBe('no-match')
  })

  it('empty query → no-match', () => {
    const r = matchOne('', catalog, 'camera')
    expect(r.decision).toBe('no-match')
  })
})

// Lens front-ring readings (issue #4, 2026-12). A ring prints the aperture
// BEFORE the focal length in its own notation ("1:1.7 50mm", "f=105mm",
// "1:1.8/55") and carries words the catalogue name orders differently
// ("Zoom Lens", "RMC" first, "Zoom+Macro", "Auto", the maker in front). A ring
// read must clear its own record (above the 0.90 floor, nothing else within
// 0.05); the cases the ring cannot decide must stay undecided.
describe('lens front-ring readings (issue #4)', () => {
  const clear: [string, string][] = [
    ['Ricoh Rikenon P 1:1.7 50mm', 'Ricoh Rikenon P 50mm f/1.7'],
    ['Pentax SMC Pentax-M 1:2 50mm', 'SMC Pentax-M 50mm f/2'],
    ['Asahi Pentax SMC Pentax-M 1:2 50mm', 'SMC Pentax-M 50mm f/2'],
    ['Super-Takumar 1:1.8/55', 'Super-Takumar 55mm f/1.8'],
    ['Olympus F.Zuiko Auto-S 1:1.8 f=38mm', 'Olympus F.Zuiko Auto-S 38mm f/1.8'],
    ['Olympus F.Zuiko Auto-S f=38mm 1:1.8', 'Olympus F.Zuiko Auto-S 38mm f/1.8'],
    ['Olympus F.Zuiko Auto-S 1:1,8 f=38mm', 'Olympus F.Zuiko Auto-S 38mm f/1.8'],
    ['Olympus F. Zuiko Auto-S 1:1.8 f=38mm', 'Olympus F.Zuiko Auto-S 38mm f/1.8'],
    ['Nikon NIKKOR-P Auto 1:2.5 f=105mm', 'Nikon Nikkor-P 105mm f/2.5'],
    ['Canon Zoom Lens EF-S 18-55mm 1:3.5-5.6 IS II', 'Canon EF-S 18-55mm f/3.5-5.6 IS II'],
    ['Canon Zoom Lens FD 100-200mm 1:5.6', 'Canon FD 100-200mm f/5.6'],
    ['Tokina RMC 80-200mm 1:4', 'Tokina 80-200mm f/4 RMC'],
    ['Soligor C/D Zoom+Macro 80-200mm 1:4.5', 'Soligor C/D 80-200mm f/4.5'],
    ['Konica Hexanon 50mm f/1.7', 'Konica Hexanon AR 50mm f/1.7'],
    ['Pentax DA 16-50mm f2.8', 'Pentax SMC DA 16-50mm f/2.8 ED AL (IF) SDM'],
  ]
  for (const [query, expected] of clear) {
    it(`${query} → ${expected}`, () => {
      const r = matchOne(query, catalog, 'lens')
      expect(r.decision).toBe('auto')
      expect(r.best?.entry.title).toBe(expected)
      expect(r.best!.s).toBeGreaterThan(AUTO) // clear-cut: above the floor…
      const second = r.scored[1]
      expect(second ? r.best!.s - second.s : 1).toBeGreaterThanOrEqual(0.05) // …nothing within 0.05
    })
  }

  it('the mount/series word still has to agree — MC W.ROKKOR is not the MD record', () => {
    const r = matchOne('Minolta MC W.ROKKOR 1:3.5 f=28mm', catalog, 'lens')
    expect(r.best!.s).toBeLessThanOrEqual(AUTO) // the floor is the most it gets
  })

  it('FD and FDn cannot be told apart from the ring — both come back together', () => {
    const r = matchOne('Canon 50mm 1:1.4', catalog, 'lens')
    const fd = r.scored.find((c) => c.entry.title === 'Canon FD 50mm f/1.4')
    const fdn = r.scored.find((c) => c.entry.title === 'Canon FDn 50mm f/1.4')
    expect(fd).toBeTruthy()
    expect(fdn).toBeTruthy()
    expect(Math.abs(fd!.s - fdn!.s)).toBeLessThan(0.05)
    const second = r.scored[1]
    expect(second ? r.best!.s - second.s : 1).toBeLessThan(0.05) // not clear-cut
  })

  it('"Lens FD 50mm 1:1.8" stays undecided between FD and FDn', () => {
    const r = matchOne('Canon Lens FD 50mm 1:1.8', catalog, 'lens')
    expect(r.best!.s).toBeLessThanOrEqual(AUTO)
  })

  it('word order does not change the answer for the Minolta 135mm', () => {
    const a = matchOne('Minolta MC TELE ROKKOR-PF 1:2.8 f=135mm', catalog, 'lens')
    const b = matchOne('Minolta MC TELE ROKKOR-PF 135mm F2.8', catalog, 'lens')
    expect(b.best?.entry.id).toBe(a.best?.entry.id)
    expect(a.best!.s).toBeLessThanOrEqual(AUTO) // and never clear-cut either way
    expect(b.best!.s).toBeLessThanOrEqual(AUTO)
  })
})

describe('precision guards — no cross-maker lens links or false camera auto-links', () => {
  it('Nikon lens queries never auto-link third-party lenses (Kiron/Oshiro/Pentacon/Sun/Sears/TTArtisan)', () => {
    const cases: [string, RegExp][] = [
      ['Nikon Nikkor 28mm f2.8', /nikon|nikkor/i],
      ['Nikon Nikkor-O Auto 35mm f2', /nikon|nikkor/i],
      ['Nikon Nikkor-Q Auto 20cm f/4', /nikon|nikkor/i],
      ['Nikon Nikkor 50mm f/1.4 (non-AI)', /nikon|nikkor/i],
      ['Nikon Nikkor-H.C 5cm f/2 (Black band)', /nikon|nikkor/i],
      ['Nikon Nikkor-Q.C 13.5cm f/3.5 BLACK', /nikon|nikkor/i],
      ['Nikon Nikkor-N Auto 24mm f/2.8', /nikon|nikkor/i],
      ['Nikon Nikkor-S Auto 35mm f/2.8', /nikon|nikkor/i],
    ]
    for (const [q, re] of cases) {
      const r = matchOne(q, catalog, 'lens')
      expect(r.decision).toBe('auto')
      expect(r.best?.entry.title).toMatch(re)
    }
  })

  it('third-party lens queries never auto-link a DIFFERENT manufacturer', () => {
    const forbidden: [string, RegExp][] = [
      ['Kalimar 28mm f/2.8 MC', /zenitar|mitsuki|kiron|tokina/i],
      ['Osawa MC 28mm f/2.8', /makinon|mitakon|kiron/i],
      ['Quantaray 50mm f/2.8 Macro', /sigma/i],
      ['DeJur Automatic 135mm f/2.8', /elicar|bushnell/i],
      ['Zuiho Honor 135mm f/3.5 LTM', /olympus|zuiko/i],
    ]
    for (const [q, bad] of forbidden) {
      const r = matchOne(q, catalog, 'lens')
      if (r.decision === 'auto') expect(r.best?.entry.title).not.toMatch(bad)
    }
  })

  it('Soligor Tele-auto 200mm f/3.5 links to Soligor, not Tokina', () => {
    const r = matchOne('Soligor Tele-auto 200mm f/3.5', catalog, 'lens')
    expect(r.decision).toBe('auto')
    expect(r.best?.entry.title).toMatch(/soligor/i)
  })

  it('Hasselblad 500C w/ Planar 80mm f/2.8 links to 500 C, not 500C/M 25 Years', () => {
    const r = matchOne('Hasselblad 500C w/ Planar 80mm f/2.8', catalog, 'camera')
    expect(r.best?.entry.title).not.toMatch(/25 Years/i)
  })

  it('Zeiss Ikon catalog-number queries do not auto-link a DIFFERENT catalog number', () => {
    for (const q of ['Zeiss Ikon Contessa 533/24', 'Zeiss Ikon Nettar 517/16', 'Zeiss Ikon Ikonta 520/18']) {
      const r = matchOne(q, catalog, 'camera')
      expect(r.decision).not.toBe('auto')
    }
  })

  it('Canon PowerShot and Polaroid Land shorthand rules work systematically', () => {
    expect(matchOne('Canon A530', catalog, 'camera').best?.entry.title).toBe('Canon Powershot A530')
    expect(matchOne('Canon SX130 IS', catalog, 'camera').best?.entry.title).toBe('Canon Powershot SX130 IS')
    expect(matchOne('Land 110', catalog, 'camera').best?.entry.title).toBe('Polaroid 110')
    expect(matchOne('SX-70 Land', catalog, 'camera').best?.entry.title).toBe('Polaroid SX-70')
    expect(matchOne('Shanghai 上海 Shanghai 58-II (4 screws) 上海', catalog, 'camera').best?.entry.title).toBe('Shanghai 58-II')
  })
})

describe('under-specified lens names stay undecided for EVERY maker (not just Canon FD/FDn)', () => {
  const underSpec = [
    'Minolta 50mm 1:1.7',
    'Minolta 50mm f/1.7',
    'Minolta 1:1.7 50mm',
    'Minolta 28mm f/2.8',
    'Canon 100mm f/4 Macro',
    'Canon 100mm 1:4 Macro',
    'Canon 85mm f/1.8',
    'Nikon 50mm f/1.4',
    'Nikon 28mm f/2.8',
    'Pentax 50mm f/1.7',
    'Olympus 50mm f/1.8',
    'Leica 50mm f/2',
    'Sony 50mm f/1.8',
    'Sigma 50mm f/1.4',
    'Tamron 90mm f/2.8 Macro',
    'Tokina 28mm f/2.8',
    'Mamiya 80mm f/2.8',
    'Carl Zeiss 50mm f/1.4',
    'Vivitar 135mm f/2.8',
    'Bronica 40mm f/4',
    'Yashica 28mm f/2.8',
  ]
  for (const q of underSpec) {
    it(`${q} is ambiguous and never clear-cut`, () => {
      const r = matchOne(q, catalog, 'lens')
      expect(r.ambiguous).toBe(true)
      const second = r.scored[1]
      const clear = Boolean(r.best && r.decision === 'auto' && r.best.s > AUTO && (!second || r.best.s - second.s >= 0.05))
      expect(clear).toBe(false)
    })
  }

  it('a specific lens query with its series/mount word STILL resolves clear-cut', () => {
    for (const [q, expected] of [
      ['Minolta AF 50mm f/1.7', 'Minolta AF 50mm f/1.7'],
      ['Minolta MD Rokkor 50mm f/1.7', 'Minolta MD Rokkor 50mm f/1.7'],
      ['Canon EF 85mm f/1.8 USM', 'Canon EF 85mm f/1.8 USM'],
      ['Nikon Nikkor 50mm f/1.4 Ai-S', 'Nikon Nikkor 50mm f/1.4 Ai-S'],
      ['SMC Pentax-M 50mm f/1.7', 'SMC Pentax-M 50mm f/1.7'],
    ] as const) {
      const r = matchOne(q, catalog, 'lens')
      expect(r.decision, q).toBe('auto')
      expect(r.ambiguous, q).toBe(false)
      expect(r.best?.entry.title, q).toBe(expected)
      expect(r.best!.s, q).toBeGreaterThan(AUTO)
    }
  })
})
