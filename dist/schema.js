/**
 * The gearbook asset CONTRACT.
 *
 * This file is the promise the published asset makes, and the means to check
 * it. The same artifact is used at three checkpoints:
 *
 *   forge     gate before publish     "we will not ship a broken asset"
 *   library   test on build           "what we ship matches what we promise"
 *   consumer  CI on the installed dep "what we got is what was promised"
 *
 * A shape change therefore goes loud in all three places on the same day,
 * instead of surfacing months later as a wrong spec on a product page.
 *
 * Deliberately dependency-free — no ajv, no zod. The forge is plain .mjs with
 * no build step, and a schema that cannot run there is a schema that does not
 * get run. `ASSET_SCHEMA` is emitted as standard JSON Schema for tooling that
 * wants it; `validateAsset` is the executable version.
 */
export const MARKETS = ['us', 'intl', 'eu', 'jp'];
/**
 * How an alias came to exist. See `validateAsset` for why this matters.
 *
 * `maker` (asset 2026-07-27) is the mirror of `shorthand`: where shorthand
 * drops a maker the name already leads with, maker PREPENDS one the name never
 * carried. 15% of camera records have a `manufacturer` appearing nowhere in
 * their name — "Leotax D IV" is made by Shōwa Kōgaku, "Opema" by Meopta — and a
 * seller types the maker because it is engraved on the camera. Unlike
 * shorthand, it is a name a person genuinely says, so it counts as spoken
 * (names.ts HUMAN_VIA).
 *
 * `ring` (schema 1.1.0, 2026-12-17) is the wording ENGRAVED ON A LENS FRONT
 * RING, where it differs from the catalogue name by wording rather than by
 * numbers: the maker in front ("Asahi", "Asahi Pentax"), "Auto", "Lens" /
 * "Zoom Lens", a coating word placed first ("RMC"), a series word
 * ("Zoom+Macro", "AR"), and the ring's own numeral habit (`1:2.8`, `f=105mm`,
 * `1:1.8/55`). The catalogue names a lens by its optical facts
 * ("Rikenon P 50mm f/1.7"); a ring is read as "1:1.7 50mm". It is a SEARCH
 * key, not a name to display in an "also known as" list, so it is not spoken
 * (names.ts HUMAN_VIA).
 */
export const ALIAS_VIA = ['name', 'market', 'superseded', 'shorthand', 'punctuation', 'correction', 'maker', 'ring'];
export const CONFIDENCE = ['high', 'medium', 'low'];
/**
 * How a body reaches a film format that is not its native one.
 *
 *   adapter  a purpose-made kit (Yashica 635's 35mm conversion)
 *   back     an interchangeable magazine (Bronica ETR 35mm and Polaroid backs)
 *   insert   a different film insert in the same magazine (Hasselblad A16)
 *   mask     a frame mask that changes the exposed area
 *   respool  no hardware — the film is the same, wound on another spool.
 *            This is the 620 case: 620 IS 120 emulsion on a thinner spool.
 */
export const TAKES_VIA = ['adapter', 'back', 'insert', 'mask', 'respool'];
/**
 * The VIEWING/FOCUSING system — how the photographer sees and focuses the shot.
 * Single-valued: a camera has exactly one finder, or we do not know it.
 *
 * This is half of the replacement for `camera_type`, which collapsed four
 * independent questions into one field and therefore could not say "folding
 * SLR" at all. `traits` is the other half. See TRAITS.
 *
 * `other` means "we looked and it is none of these", which is a different fact
 * from `null` ("not known") — 357 records depend on that distinction.
 * `pinhole` is here rather than in TRAITS because a pinhole IS the finder-less
 * focusing system, not a modifier on one. `pseudo-tlr` likewise: its whole
 * point is that the top lens is NOT a taking-lens reflex, so calling it a `tlr`
 * with a modifier would make the finder axis say something false.
 *
 * `compact` replaced `point-and-shoot` here, and the swap is the same lesson as
 * `half-frame` below, one axis over. Every other value answers "how do you AIM
 * it"; point-and-shoot answered "how much does it do for you" — a different
 * question competing for the same single-valued slot. An Olympus Mju-II had to
 * choose between having an optical finder and being a snapshot camera, and the
 * data chose wrong 1,262 times: cameras whose source record NAMES a fixed
 * internal finder shipped as point-and-shoot with that finder discarded. The
 * automation fact is now the `point-and-shoot` TRAIT, so both ship.
 *
 * `compact` used to sit here and was retired in v5.0.0 — the same lesson a
 * second time, one value later. It was defined as "what body_type says when
 * there is no finder to name", which is not a viewing system but the ABSENCE
 * of a claim about one, wearing a form-factor name. The data showed exactly
 * that: `compact` had a median year of 2002 against `viewfinder`'s 1964, was
 * 49% digital against 0%, and its share of the two rose monotonically from 0%
 * of pre-1910 bodies to 91% of 2010s ones. It was behaving as a date stamp.
 * Worse, the boundary tracked how chatty the source was rather than the
 * camera: 2,457 `viewfinder` bodies carried the point-and-shoot trait (the
 * Olympus Trip, the Konica Big Mini — compacts by any reading) purely because
 * a source happened to mention their finder, while 1,109 FILM bodies were
 * called `compact` when the honest answer was that nobody recorded a finder.
 *
 * The split: `screen-only` is the real, checkable fact `compact` was reaching
 * for — the rear screen is the only finder — and it applies where a source
 * states it. Where no source states any finder, body_type is now null, which
 * says "unknown" instead of asserting one. The form-factor fact moved to the
 * `compact` TRAIT, so a Trip is `viewfinder` + `compact` and both ship.
 *
 * `box` and `bridge` are still not viewing systems, and stay: `box` is a
 * period form with no competing finder claim and `bridge` is a term buyers
 * actually search. This list has never been purely one axis; the fix was for
 * the one value whose impurity was costing 9,000 records their finder.
 */
export const BODY_TYPES = [
    'slr', 'tlr', 'pseudo-tlr', 'rangefinder', 'viewfinder', 'view', 'box',
    'screen-only', 'bridge', 'mirrorless', 'pinhole', 'other',
];
/**
 * Display label for each BODY_TYPES value. Ships with the vocabulary rather
 * than living app-side because every consumer was hand-rolling this exact
 * map — camera-inventory's storefront kept its own copy
 * (`lib/specs/vocabulary.ts`) that had to be kept in sync by hand across
 * repos. The label IS part of the vocabulary's contract: a new value with no
 * corresponding label is as broken as a value outside BODY_TYPES, which is
 * what the contract test below checks.
 */
export const BODY_TYPE_LABELS = {
    'slr': 'SLR',
    'tlr': 'TLR',
    'pseudo-tlr': 'Pseudo TLR',
    'rangefinder': 'Rangefinder',
    'viewfinder': 'Viewfinder',
    'view': 'View camera',
    'box': 'Box',
    'screen-only': 'Screen only',
    'bridge': 'Bridge',
    'mirrorless': 'Mirrorless',
    'pinhole': 'Pinhole',
    'other': 'Other',
};
/**
 * Orthogonal modifiers — form factor and purpose. Multi-valued, because a
 * `klapp stéréo` is genuinely both folding and stereo, and the old model made
 * that unsayable: 425 records in the source corpus name two axes and shipped
 * with one.
 *
 * NOT here: anything another field already answers. `instant` and `digital`
 * belong to `medium`, `dslr`/`mirrorless` restated `medium` and are now
 * `body_type` + `medium`, and film size belongs to `format`. A trait that
 * duplicates a field is how the original defect started.
 *
 * `half-frame` was in this list for one release and is the rule proving itself:
 * it is a `frame_size` (18×24 mm), and shipping it as a trait too meant 60 of
 * 68 records stated the same fact twice, 4 stated it in contradiction with
 * their own frame_size (one of them 24×36 mm — full frame), and 101 records
 * with an 18×24 frame_size never got the trait, so it was useless as a filter
 * as well. One fact, one field.
 *
 * `motorized` was retired on that same reasoning and then restored — see the
 * note on the value itself. The rule was right; the premise was not.
 */
export const TRAITS = [
    // form factor
    'folding', 'subminiature', 'panoramic', 'stereo',
    // purpose / genre
    'press', 'aerial', 'detective', 'movie', 'underwater', 'toy', 'magazine',
    // output — NOT a medium. A camera that exposes a sensor and prints on ZINK
    // paper captures digitally; the instant part happens afterwards. `medium`
    // answers what the image is captured ON, so these are medium=digital, and
    // this trait is where the printing lives. ZINK is the tell: dye-crystal
    // thermal paper, no emulsion, no development — never a capture medium.
    'instant-print',
    // Restored after being retired for want of a source: collection-appareils'
    // `Avancement` field states the film transport on 16,315 records, and 2,037
    // of them say a motor drives it. The rule held — a value nothing can
    // populate does not belong — it was the premise that was wrong.
    'motorized',
    // automation — moved off body_type, where it was the odd member of a list of
    // viewing systems. Asserted only where BOTH halves are stated: the source
    // files the camera under Compact AND names the focus as autofocus or
    // fix-focus (3,545 records). The 1,442 manual scale-focus compacts are
    // excluded on purpose — on a Penti I you set the distance yourself, which is
    // the opposite of the claim — as are fix-focus box cameras, which the source
    // never files under Compact. Note this does NOT duplicate `compact`: an
    // Mju-II is body_type `viewfinder` (its finder is stated) AND trait
    // point-and-shoot, so neither value implies the other.
    'point-and-shoot',
    // form factor — the half of the retired `compact` body_type that was a real
    // claim, now on the axis where it belongs. Asserted from the source's own
    // Compact filing, WITHOUT the focus condition point-and-shoot carries: a
    // Rollei 35 is a compact and is emphatically not a point-and-shoot (you set
    // the distance yourself), so the two traits are independent and a body can
    // wear either, both, or neither. Being a trait, it coexists with a finder —
    // which is the whole point, since the value it replaces could not.
    'compact',
];
/** Display label for each TRAITS value. See BODY_TYPE_LABELS for why these ship with the vocab. */
export const TRAIT_LABELS = {
    'folding': 'Folding',
    'subminiature': 'Subminiature',
    'panoramic': 'Panoramic',
    'stereo': 'Stereo',
    'press': 'Press',
    'aerial': 'Aerial',
    'detective': 'Detective',
    'movie': 'Movie',
    'underwater': 'Underwater',
    'toy': 'Toy',
    'magazine': 'Magazine',
    'instant-print': 'Instant print',
    'motorized': 'Motorized',
    'point-and-shoot': 'Point & shoot',
    'compact': 'Compact',
};
/**
 * A lens is sold in the mounts it is sold in — that is a SET, and it was
 * shipping as a comma-joined string.
 *
 * 1,292 of 5,013 lenses carry more than one: a third-party zoom exists as
 * "Contax/Yashica, Canon FD, Konica AR, M42, Nikon F, Olympus OM, Pentax K,
 * Minolta SR", one value, unsearchable. So the most valuable question anyone
 * asks of this index — *what fits my camera?* — could only be answered by
 * string equality, and equality hides most of the answer:
 *
 *   Nikon F      412 lenses by equality    1,320 by membership    908 hidden
 *   Pentax K     323                       1,038                  715
 *   Canon EF     168                         701                   533
 *
 * `mounts` is that set. `mount` still ships, derived by joining it, so nothing
 * downstream breaks while consumers move over — and because it is derived from
 * the same array, the two can no longer disagree.
 *
 * Cameras keep singular `lens_mount`: a body has one native mount.
 */
export const MOUNTS_FIELD = 'mounts';
// ── the spec vocabularies ───────────────────────────────────────────────────
// These describe the `data` object's enum-typed fields. They lived only in the
// FORGE's private schema/ folder until schema v1.0.0, which meant the published
// asset shipped values from a vocabulary no consumer could read: an integrator
// could see `format: "620"` and had no way to learn what the other 52 values
// were, whether the list was closed, or that `135` folds to `35mm`. Publishing
// the data without its vocabulary is publishing half a fact.
//
// They live HERE, beside the validator, for the same reason everything else in
// this file does — a rule written twice is a rule that disagrees with itself.
// That has already happened once on exactly these fields: `semi-auto` was legal
// in the forge's schema and absent from the library's, so the forge gate passed
// an asset the shipped contract rejected (see contract.test.ts, "admits no
// exposure mode outside the declared vocabulary"). The forge should import
// these rather than restate them.
/** What the image is captured ON. Selects which carrier/image pair is populated. */
export const MEDIUMS = ['film', 'instant', 'digital', 'plate', 'other'];
/**
 * The RECORDING FORMAT — the carrier you load, not the image you expose on it.
 * That distinction is the schema's central rule: one carrier hosts many frame
 * sizes and one frame size appears on many carriers, so a 6×6 Hasselblad and a
 * 6×17 Fuji GX617 are BOTH `format: "120"` and differ only in `frame_size`.
 * Neither field is derivable from the other, which is why both ship.
 *
 * Single-valued and canonically spelled. `135` is the ISO name for the cassette
 * this list calls `35mm` and folds to it; a body that takes more than one
 * carrier states the extras in `also_takes`; a bare frame size ("6x9") is
 * `frame_size`'s answer, not this field's.
 *
 * Not just film: it also carries the instant-film types and the literal value
 * `digital`, which is why it is `format` and not `film_format`.
 */
export const FORMATS = [
    // roll film in current or recent manufacture
    '35mm', '120', '220', '620', '616', '116', '117', '127', '126', '110', '828',
    'APS', 'disc',
    // cine
    '8mm', 'Super 8', '9.5mm', '11.5mm', '16mm', '17.5mm', '20mm', '70mm',
    // the historic Kodak roll numbers, plus the odd cassettes. These are not
    // variants of 120 — they are carriers the corpus STATES on 971 records that
    // had no format at all before they were added.
    'Bolta', '101', '103', '104', '105', '118', '122', '123', '124', '125', '129', '130',
    'Rapid', 'Karat', 'Minox', 'Hit', 'Film Pack', 'Kodak Instant',
    // sheet and plate
    'sheet', 'plate', 'roll-other',
    // instant
    'Instax Mini', 'Instax Square', 'Instax Wide', 'Polaroid 600', 'Polaroid SX-70',
    'Polaroid i-Type', 'Polaroid Spectra', 'Polaroid pack film (100)',
    'Polaroid roll film (Type 40)', 'ZINK (Zero-Ink)',
    // not film at all
    'digital', 'other',
];
/** How the shutter is built. */
export const SHUTTER_TYPES = ['focal-plane', 'leaf', 'electronic', 'rotary', 'guillotine', 'other'];
/**
 * The meter's CELL, or `TTL` for where it reads. A value here implies
 * `metered: 1`; `metered` may be 1 with no meter_type when a source says
 * "metered" without saying how.
 */
export const METER_TYPES = ['selenium', 'CdS', 'SPD', 'silicon', 'TTL', 'other'];
/**
 * Digital sensor CONSTRUCTION — orthogonal to size class. A full-frame sensor
 * can be CCD or CMOS; a CCD can be full-frame or 1/2.3in.
 *
 * Fuji's generations ("Super CCD HR", "Super CCD SR") fold to one `Super CCD`:
 * the suffix is a generation, not a technology, and shipping each spelling made
 * one fact look like four.
 */
export const SENSOR_TECHS = ['CCD', 'CMOS', 'BSI-CMOS', 'Live-MOS', 'NMOS', 'Super CCD', 'LBCAST', 'Foveon', 'other'];
/**
 * Digital sensor SIZE CLASS — the digital analog of `format`. Not the
 * dimensions (`sensor_size`) and not the technology (`sensor_tech`).
 *
 * Half closed list, half pattern, and the split is deliberate. The named
 * classes below are stable. The video-tube designations are not: makers keep
 * minting new ones (1/2.33in, 1/1.65in), so a closed list turned every new
 * sensor into vocabulary debt. The PATTERN pins the part that actually went
 * wrong, which was the spelling — this field once carried 45 distinct strings
 * for about twelve sensors, with `1/2.3in`, `1/2.3"`, `1/2.3`, `1/2.3-inch` and
 * `1/2.3 inch` all shipping at once, so a filter on any one of them found a
 * fifth of the cameras it should have.
 */
export const SENSOR_FORMATS = [
    'full-frame', 'APS-H', 'APS-C', 'Four-Thirds', '1-inch', 'medium-format-digital', 'other',
];
/** Canonical form of a video-tube sensor class: `N/Min`, no trailing zeros. */
export const SENSOR_FORMAT_PATTERN = '^[0-9]+(\\.[0-9]+)?/[0-9]+(\\.[0-9]+)?in$';
/** Canonical form of `sensor_size`: `W×H mm`, U+00D7, long edge first. */
export const SENSOR_SIZE_PATTERN = '^[0-9]+(\\.[0-9]+)?×[0-9]+(\\.[0-9]+)? mm$';
/**
 * Exposure modes the body offers. Multi-valued, `[]` when none is stated.
 *
 * `semi-auto` is match-needle: a coupled meter tells you and YOU set both
 * dials. It is not a priority mode (the camera sets nothing) and not bare
 * `manual` (the meter is coupled) — Canon FTb, Yashica-Mat 124G, Praktica VLC.
 * It is the value that proved these tables must live in one place: the forge
 * allowed it, this library did not, and the gate passed an asset the contract
 * rejected.
 *
 * Scene modes (`landscape`), drive modes (`burst`) and flash settings are NOT
 * exposure modes and were filtered out of this field upstream.
 */
export const EXPOSURE_MODES = [
    'manual', 'semi-auto', 'aperture-priority', 'shutter-priority', 'program', 'auto', 'bulb',
];
/** Prime, zoom, or neither. Applies to lens records AND to a camera's `fixed_lens`. */
export const LENS_TYPES = ['prime', 'zoom', 'other'];
/**
 * DEPRECATED — derived from `body_type` + `traits` + `medium`, removed in
 * contract v2. Published only so an integrator can decode a field the asset
 * still carries; nothing new should read it.
 *
 * It asked four questions at once (viewing system, form factor, purpose, output
 * medium) and therefore could not express "folding SLR" at all. Where the data
 * tried, it contradicted itself: 171 records said folding AND something else,
 * and 26 said `folder` with `folding: 0`.
 */
export const CAMERA_TYPES = [
    'slr', 'dslr', 'tlr', 'pseudo-tlr', 'rangefinder', 'viewfinder', 'point-and-shoot',
    'mirrorless', 'bridge', 'folder', 'box', 'view', 'press', 'pinhole', 'instant',
    'stereo', 'subminiature', 'panoramic', 'movie', 'aerial', 'underwater', 'detective',
    'toy', 'magazine', 'other',
];
// ── versioning ──────────────────────────────────────────────────────────────
/**
 * Current contract version — the BREAKING one. Bumped only when a consumer must
 * change code to keep working. Equal to the published schema's major.
 */
export const ASSET_CONTRACT = 1;
/**
 * Version of the PUBLISHED JSON Schema (`schema/gearbook-asset.schema.json`).
 *
 *   MAJOR  === ASSET_CONTRACT. A field or vocabulary value REMOVED or
 *              retyped, a constraint tightened — anything that can invalidate
 *              a document that was valid before, or code that read it.
 *   MINOR  A field or vocabulary value ADDED, a constraint relaxed. Old
 *          documents stay valid and old consumers keep working: `data` is an
 *          open object precisely so this needs no coordinated release.
 *   PATCH  Descriptions, titles, examples. No shape change whatsoever.
 *
 * Tying MAJOR to ASSET_CONTRACT rather than to the npm version is deliberate.
 * The package version moves on every data refresh — 5.2.2 is mostly asset
 * regenerations — and a schema version that churned with the data would tell an
 * integrator nothing about whether their parser still works.
 *
 * Every value this has ever held is listed, dated, in schema/CHANGELOG.md, and
 * a test fails if this one is not.
 */
export const SCHEMA_VERSION = '1.1.0';
/** Release date of SCHEMA_VERSION, ISO 8601. Must match its CHANGELOG entry. */
export const SCHEMA_RELEASED = '2026-12-17';
/** Where the published schema is served. The `$id` of the generated document. */
export const SCHEMA_BASE_URL = 'https://ewalfish.github.io/gearbook-explorer/schema';
// ── the published JSON Schema ────────────────────────────────────────────────
// Standard JSON Schema 2020-12, generated from the vocabularies above and
// written to schema/gearbook-asset.schema.json by `npm run build:schema`.
//
// It exists because `validateAsset` below — the executable contract — is
// JavaScript, and half the point of publishing a spec index is that something
// which is not JavaScript can read it. A Python importer, a Postgres loader or
// a partner's ETL job cannot import this file; they can all consume a JSON
// Schema document.
//
// GENERATED, not hand-written, and that is the whole design. The forge already
// keeps a second copy of these rules in its private schema/ folder, and the two
// have drifted twice — once on `semi-auto` (forge legal, library illegal, so
// the gate passed an asset the contract rejected) and once on a stale committed
// `dist/`, which failed 4,086 times on an asset that was completely correct. A
// third hand-maintained copy, this one facing the public, would drift the same
// way and be the most expensive one to be wrong. So: one set of constants, a
// generator, and a test that fails if the committed document is not what the
// generator produces today.
const ID = { type: 'string', pattern: '^[0-9a-f]{16}$' };
const NONEMPTY = { type: 'string', minLength: 1 };
/** Nullable in the wire format: `fixed_lens` states its unknowns explicitly. */
const nullable = (t, extra = {}) => ({ type: Array.isArray(t) ? [...t, 'null'] : [t, 'null'], ...extra });
/**
 * A 0/1 integer, not a boolean. `folding`, `metered` and `dx_coding` ship this
 * way on all 17k records and always have; declaring them `boolean` — as the
 * forge's private schema still does — would describe an asset that does not
 * exist. Documented rather than "fixed": changing the wire type is a MAJOR, and
 * the value is unambiguous.
 */
const FLAG = { type: 'integer', enum: [0, 1] };
/** Every spec field a CAMERA record's `data` object may carry. */
const cameraData = () => ({
    type: 'object',
    description: 'Facts about the camera. Every field is OPTIONAL: absent means no source stated it, ' +
        'never "false" or "none". Null-valued fields are omitted rather than written as null.',
    properties: {
        name: { ...NONEMPTY, description: 'Repeats the record `name`. Present for historical reasons; prefer the envelope.' },
        manufacturer: { ...NONEMPTY, description: 'The company, never a coating or series prefix ("SMC", "Carl") and never a placeholder.' },
        country: { ...NONEMPTY, description: 'Where it was BUILT — not where it was sold. Both Minolta market twins are "Japan".' },
        year_introduced: { type: 'integer', minimum: 1800, maximum: 2100 },
        year_discontinued: { type: 'integer', minimum: 1800, maximum: 2100 },
        weight_g: {
            type: 'integer', minimum: 1,
            description: 'Grams. Body only for an interchangeable-lens camera, the complete camera for a fixed-lens one. ' +
                'Measured or absent, never estimated — a with-lens figure inflates a body by most of a lens.',
        },
        manual_url: {
            type: 'string', format: 'uri', pattern: '^https?://',
            description: 'The PAGE hosting an instruction manual, never a direct PDF hotlink. Deliberate politeness ' +
                'toward the volunteer archives (butkus.org, archive.org) that host them.',
        },
        variants: { $ref: '#/$defs/variant_list' },
        market_names: { $ref: '#/$defs/market_names' },
        // ── the carrier/image pair ──
        medium: { enum: [...MEDIUMS], description: 'What the image is captured ON. Selects which of the two field sets below is populated.' },
        format: {
            enum: [...FORMATS],
            description: 'The carrier the camera LOADS — film type, instant type, or the literal "digital". ' +
                'NOT the image size: a 6×6 and a 6×17 camera are both format "120". Single-valued; ' +
                'extras go in `also_takes`. "135" is folded to "35mm".',
        },
        frame_size: {
            ...NONEMPTY,
            description: 'The EXPOSED IMAGE on film or plate, independent of `format`. 35mm and sheet carry an explicit ' +
                'unit ("24×36 mm", "9×12 cm"); medium format carries the trade nominal ("6×6 cm", "6×4.5 cm"). ' +
                'Uses U+00D7, not the letter x. Null for digital — see `sensor_size`.',
            examples: ['24×36 mm', '6×6 cm', '18×24 mm', '9×12 cm'],
        },
        also_takes: { $ref: '#/$defs/also_takes' },
        // ── the digital triple ──
        sensor_format: {
            description: 'Digital size CLASS — the digital analog of `format`. Named classes are a closed list; ' +
                'video-tube designations match a pattern because makers keep minting new ones.',
            anyOf: [{ enum: [...SENSOR_FORMATS] }, { type: 'string', pattern: SENSOR_FORMAT_PATTERN }],
            examples: ['APS-C', 'full-frame', '1/2.3in'],
        },
        sensor_size: {
            type: 'string', pattern: SENSOR_SIZE_PATTERN,
            description: 'Digital PHYSICAL DIMENSIONS, "W×H mm", long edge first — the digital analog of `frame_size`. ' +
                'Dimensions only: a size class belongs in `sensor_format` (it was duplicated here on 523 records) ' +
                'and a bare "CMOS" in `sensor_tech` (96 more).',
            examples: ['36×24 mm', '23.6×15.6 mm'],
        },
        sensor_tech: { enum: [...SENSOR_TECHS], description: 'Sensor CONSTRUCTION — orthogonal to size and to class.' },
        sensor_resolution_mp: { type: 'number', exclusiveMinimum: 0, description: 'Effective megapixels.' },
        // ── the two type axes ──
        body_type: {
            enum: [...BODY_TYPES],
            description: 'The VIEWING/FOCUSING system — how the photographer sees and focuses. Single-valued. ' +
                'Absent means NOT KNOWN; "other" means we looked and it is none of these, which is a different ' +
                'fact that 357 records depend on. Form factor and purpose are `traits`, not this.',
        },
        traits: {
            type: 'array', minItems: 1, uniqueItems: true, items: { enum: [...TRAITS] },
            description: 'Orthogonal form-factor and purpose modifiers. Multi-valued, because a klapp stéréo is genuinely ' +
                'both folding and stereo. SORTED on the wire, so a diff of two builds shows changes, not reordering.',
        },
        camera_type: {
            enum: [...CAMERA_TYPES], deprecated: true,
            description: 'DEPRECATED — derived from body_type + traits + medium. Removed in contract v2. Read the axes instead.',
        },
        folding: { ...FLAG, deprecated: true, description: 'DEPRECATED — the `folding` trait as a 0/1 flag. Removed in contract v2.' },
        // ── lens ──
        lens_mount: {
            ...NONEMPTY,
            description: 'The native mount of an interchangeable-lens body. Set XOR `fixed_lens`. Singular — a body has one mount.',
            examples: ['Nikon F', 'M42 screw', 'Canon EF'],
        },
        fixed_lens: { $ref: '#/$defs/fixed_lens' },
        // ── exposure ──
        shutter_type: { enum: [...SHUTTER_TYPES] },
        shutter_speeds: { ...NONEMPTY, description: 'The range as the source states it — free text, not parsed.', examples: ['8s-1/1000 + B', '1/50-1/600'] },
        metered: { ...FLAG, description: 'Has a built-in light meter. Absent when no source makes it clear.' },
        meter_type: { enum: [...METER_TYPES], description: 'The meter cell, or TTL for where it reads. Implies metered = 1.' },
        exposure_modes: {
            type: 'array', uniqueItems: true, items: { enum: [...EXPOSURE_MODES] },
            description: 'Empty when none is stated. Scene, drive and flash modes are deliberately excluded — none of them is an exposure mode.',
        },
        iso_manual_range: { ...NONEMPTY, description: 'The film-speed range settable BY HAND on the dial. Free text.', examples: ['25-1600', 'ASA 12-3200'] },
        dx_coding: { ...FLAG, description: 'Reads DX-coded canisters to set film speed automatically. Only possible from ~1983.' },
        dx_range: { ...NONEMPTY, description: 'The ISO range the DX reader detects. Free text.', examples: ['25-5000'] },
        batteries: {
            type: 'array', items: NONEMPTY,
            description: 'Normalized cell designations. EMPTY IS AMBIGUOUS — it means fully mechanical OR unknown, ' +
                'so never render it as "no battery required". Some designations are long dead: a PX625 is a ' +
                '1.35 V mercury cell, banned, and a 1.5 V alkaline in its place misreads the meter.',
            examples: [['AA'], ['PX625'], ['2CR5']],
        },
    },
});
/** Every spec field a LENS record's `data` object may carry. */
const lensData = () => ({
    type: 'object',
    description: 'Facts about the lens. Every field is OPTIONAL; absent means no source stated it.',
    properties: {
        name: { ...NONEMPTY, description: 'Repeats the record `name`. Prefer the envelope.' },
        manufacturer: NONEMPTY,
        year_introduced: { type: 'integer', minimum: 1800, maximum: 2100 },
        year_discontinued: { type: 'integer', minimum: 1800, maximum: 2100 },
        weight_g: { type: 'integer', minimum: 1, description: 'Grams, bare lens — no caps, hood or adapter.' },
        variants: { $ref: '#/$defs/variant_list' },
        mounts: {
            type: 'array', minItems: 1, uniqueItems: true, items: NONEMPTY,
            description: 'Every mount this lens was sold in. THE FIELD TO QUERY: a third-party zoom exists in eight ' +
                'mounts, and while this was a comma-joined string, "what fits my camera?" could only be asked ' +
                'by string equality — which hid 908 of the 1,320 lenses that fit a Nikon F. Test membership.',
            examples: [['Nikon F'], ['Sony E', 'Fujifilm X', 'Nikon Z']],
        },
        mount: {
            ...NONEMPTY, deprecated: true,
            description: 'DEPRECATED — exactly `mounts.join(", ")`. Derived from the array so the two cannot disagree. Use `mounts`.',
        },
        focal_length: { ...NONEMPTY, description: 'Display string. Use focal_min_mm/focal_max_mm to compare or filter.', examples: ['50mm', '35-70mm'] },
        focal_min_mm: { type: 'number', exclusiveMinimum: 0, description: 'Wide end in mm as a NUMBER. For a prime, equal to focal_max_mm.' },
        focal_max_mm: { type: 'number', exclusiveMinimum: 0, description: 'Tele end in mm as a NUMBER. For a prime, equal to focal_min_mm.' },
        lens_type: { enum: [...LENS_TYPES] },
        max_aperture: { ...NONEMPTY, description: 'Widest aperture. A range on a variable-aperture zoom.', examples: ['f/1.4', 'f/3.5-4.5'] },
        min_aperture: { ...NONEMPTY, examples: ['f/16', 'f/22'] },
        filter_size: {
            ...NONEMPTY,
            description: 'Filter thread. Usually the bare millimetre number as a STRING; a bayonet or series designation where that is what fits.',
            examples: ['52', '77', 'Bay I', 'Series VI'],
        },
        elements_groups: { ...NONEMPTY, description: 'Optical construction, "elements/groups".', examples: ['7/6', '11/8'] },
        min_focus: { ...NONEMPTY, description: 'Closest focus, free text with its unit.', examples: ['0.45 m', '0.7 m'] },
    },
});
/**
 * Build the published JSON Schema document.
 *
 * Deterministic — same constants in, byte-identical document out. That is what
 * lets a test compare the committed file against a fresh build and catch a
 * stale artifact, which is the exact failure mode that shipped a wrong
 * `dist/schema.js` for two releases.
 */
export function buildAssetSchema() {
    return {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        $id: `${SCHEMA_BASE_URL}/${SCHEMA_VERSION}/gearbook-asset.schema.json`,
        title: 'Gearbook asset',
        description: 'The Gearbook is a fact-only spec index of vintage cameras and lenses, published as four ' +
            'JSONL files. This document describes one LINE of each file — there is no root object, so ' +
            'validate each parsed line against the $def named for its file (see x-gearbook.files). ' +
            'Records are facts only: the asset carries no source names, no URLs beyond `manual_url`, ' +
            'and no per-field provenance.',
        // Everything a consumer needs to bind this document to actual files, and to
        // decide whether the version it pinned still applies. Namespaced under
        // x-gearbook because JSON Schema ignores unknown keywords and a validator
        // must not trip over them.
        'x-gearbook': {
            schemaVersion: SCHEMA_VERSION,
            released: SCHEMA_RELEASED,
            assetContract: ASSET_CONTRACT,
            changelog: 'https://github.com/ewalfish/gearbook-explorer/blob/main/schema/CHANGELOG.md',
            versioning: 'MAJOR equals the asset contract and changes only when a consumer must change code. ' +
                'MINOR adds a field or a vocabulary value. PATCH is documentation only.',
            files: {
                'cameras.jsonl': { $ref: '#/$defs/camera', description: 'One camera model per line.' },
                'lenses.jsonl': { $ref: '#/$defs/lens', description: 'One lens model per line.' },
                'aliases.jsonl': { $ref: '#/$defs/alias', description: 'Every string that should resolve to a record.' },
                'redirects.jsonl': { $ref: '#/$defs/redirect', description: 'Merged-away ids, so a stored id never rots.' },
            },
            // Rules a per-line schema structurally cannot express, listed so an
            // integrator knows they hold rather than discovering them by accident.
            invariants: [
                'id and name are both unique within a file; name is the import key.',
                'Every alias.gearbook_id resolves to a record of that gearbook_kind.',
                'Every market_names entry has a matching alias row, so every name it claims is findable.',
                'redirects is a FUNCTION: one from_id has exactly one to_id.',
                'Every redirect target is a live record, and no redirect source is one.',
                'A camera sets lens_mount XOR fixed_lens.',
            ],
        },
        $defs: {
            // ── the record envelope, shared by cameras and lenses ──
            // Open, not additionalProperties:false, and deliberately: a new envelope
            // field must be able to arrive as a MINOR without invalidating documents
            // that pinned an older schema.
            camera: {
                title: 'Camera record',
                allOf: [{ $ref: '#/$defs/envelope' }],
                properties: { data: { $ref: '#/$defs/camera_data' } },
            },
            lens: {
                title: 'Lens record',
                allOf: [{ $ref: '#/$defs/envelope' }],
                properties: { data: { $ref: '#/$defs/lens_data' } },
            },
            envelope: {
                type: 'object',
                required: ['id', 'name', 'recommended_name', 'gearbook_version', 'confidence', 'data'],
                properties: {
                    id: {
                        ...ID,
                        description: 'Stable identity: the first 16 hex of sha1("kind:normalized-name"). Deterministic, so a ' +
                            'republish does not churn ids and a stored link survives. If a record is merged away its ' +
                            'id appears in redirects.jsonl rather than disappearing.',
                    },
                    name: {
                        ...NONEMPTY,
                        description: 'The canonical model name — identity, hashing and matching. UNIQUE within the file, which ' +
                            'makes it a safe import key. Not what you show a person: see recommended_name.',
                    },
                    recommended_name: {
                        ...NONEMPTY,
                        description: 'What to DISPLAY. "Minolta Freedom/Riva Zoom 105i" where two markets named one camera ' +
                            'differently, the plain name everywhere else. Present on every record so no consumer ever ' +
                            'needs `recommended_name ?? name`.',
                    },
                    gearbook_version: {
                        type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                        description: 'The date this asset was built. Identical on every row of one build; it dates the DATA, not this schema.',
                    },
                    confidence: {
                        enum: [...CONFIDENCE],
                        description: 'How COMPLETE the spec sheet is — how explicitly a source stated the specs. Not how ' +
                            'trustworthy the record is, and never to be rendered to a buyer as a quality badge.',
                    },
                    data: { type: 'object' },
                },
            },
            camera_data: cameraData(),
            lens_data: lensData(),
            // ── shared value objects ──
            fixed_lens: {
                type: 'object',
                title: 'Permanently-attached lens',
                description: 'The lens of a fixed-lens camera (Canonet, Rollei 35, most compacts, TLRs, folders), structured ' +
                    'with the same fields as a catalog lens so it is equally queryable — "fixed-lens 35mm cameras ' +
                    'faster than f/2" is answerable. Set XOR `lens_mount`. UNLIKE the rest of `data`, this object ' +
                    'states its unknowns as explicit nulls rather than omitting the key.',
                properties: {
                    name: nullable('string', { description: 'As branded, e.g. "Color-Skopar 50mm f/2.8".' }),
                    focal_length: nullable(['string', 'number']),
                    focal_min_mm: nullable('number'),
                    focal_max_mm: nullable('number'),
                    max_aperture: nullable('string'),
                    min_aperture: nullable('string'),
                    lens_type: { anyOf: [{ enum: [...LENS_TYPES] }, { type: 'null' }] },
                    filter_size: nullable(['string', 'number']),
                    elements_groups: nullable('string'),
                },
            },
            also_takes: {
                type: 'array', minItems: 1,
                title: 'Other film this body accepts',
                description: '`format` stays the NATIVE carrier; this lists the rest and how the body reaches them. The ' +
                    'Yashica 635 shoots 6×6 on 120 and 24×36 on 35mm with its adapter kit, and one `format` string ' +
                    'can only say one of those. Most usefully it covers the 386 bodies whose native format is 620 — ' +
                    'which is 120 emulsion on a thinner spool, so "620 is discontinued" need not end the sale.',
                items: {
                    type: 'object', required: ['format'], additionalProperties: false,
                    properties: {
                        format: { enum: [...FORMATS] },
                        frame_size: NONEMPTY,
                        via: {
                            enum: [...TAKES_VIA],
                            description: 'How it gets there: adapter (a purpose-made kit) · back (an interchangeable magazine) · ' +
                                'insert (a different insert in the same magazine) · mask (changes the exposed area) · ' +
                                'respool (no hardware at all — the same film on another spool).',
                        },
                    },
                },
            },
            market_names: {
                type: 'array', minItems: 2,
                title: 'The same product, named differently by market',
                description: 'Present only where a merge happened; absent means one name everywhere. Exactly one entry is ' +
                    'primary and its `name` equals the record `name`. Every entry here also has an alias row, so ' +
                    'each name is findable. Distinct from `country`, which is where the camera was built.',
                items: {
                    type: 'object', required: ['name', 'market'], additionalProperties: false,
                    properties: {
                        name: NONEMPTY,
                        market: { enum: [...MARKETS] },
                        primary: { const: true, description: 'Present on exactly one entry — the one matching the record name.' },
                    },
                },
            },
            variant_list: {
                type: 'array', minItems: 1,
                title: 'Sub-variants of one model',
                description: 'Matching stays family-level; these exist so an intake flow can ASK which one and a listing can ' +
                    'carry the token. A listing must never claim a premium variant the seller has not confirmed.',
                items: {
                    type: 'object', required: ['name', 'tell'], additionalProperties: false,
                    properties: {
                        name: NONEMPTY,
                        tell: { ...NONEMPTY, description: 'The observable difference — what to LOOK AT to tell them apart.' },
                        premium: { type: 'boolean', description: 'This variant commands a materially higher price.' },
                    },
                },
            },
            // ── the side tables ──
            // Closed, unlike the records: these are small fixed-shape rows, and an
            // unexpected key in one is far likelier to be a producer bug than a
            // feature.
            alias: {
                type: 'object',
                title: 'Alias row',
                description: 'Every string that should resolve to a record — the table to build a lookup index from. ' +
                    'A record has many rows here, including one for its own name.',
                required: ['alias', 'gearbook_kind', 'gearbook_id', 'via'],
                additionalProperties: false,
                properties: {
                    alias: { ...NONEMPTY, description: 'The string a person might type or a listing might carry.' },
                    gearbook_kind: { enum: ['camera', 'lens'] },
                    gearbook_id: { ...ID, description: 'The record this resolves to. Always present in the matching file.' },
                    via: {
                        enum: [...ALIAS_VIA],
                        description: 'WHY this alias exists, which decides whether it may be shown to a person. ' +
                            'name (the record name) · market (a name it was genuinely sold under) · maker (the maker ' +
                            'prepended — 15% of cameras are made by a company their name never mentions) · shorthand ' +
                            '(a leading maker dropped) · superseded (a former name) · correction (hand-added) · ' +
                            'punctuation (a spelling key like "MjuII" — a SEARCH key, never another name for the camera) · ' +
                            'ring (a lens front ring\'s engraved wording — the maker in front, "Auto", "Lens"/"Zoom Lens", ' +
                            'a coating word first, a series word, and the ring\'s own numeral habit like "1:1.7 50mm" — ' +
                            'a SEARCH key, not another name for the lens).',
                    },
                    market: {
                        enum: [...MARKETS],
                        description: 'Which market. Only ever set when via is "market".',
                    },
                },
            },
            redirect: {
                type: 'object',
                title: 'Redirect row',
                description: 'A record merged into another. Follow these when resolving a stored id, or a link made before ' +
                    'the merge lands on nothing. One from_id has exactly one to_id.',
                required: ['from_id', 'from_name', 'gearbook_kind', 'to_id', 'to_name'],
                additionalProperties: false,
                properties: {
                    from_id: { ...ID, description: 'The id that no longer exists as a record.' },
                    from_name: NONEMPTY,
                    gearbook_kind: { enum: ['camera', 'lens'] },
                    to_id: { ...ID, description: 'The surviving record. Always live in the same asset.' },
                    to_name: NONEMPTY,
                },
            },
        },
    };
}
/**
 * The canonical serialization of the published schema — the exact bytes of
 * schema/gearbook-asset.schema.json.
 *
 * It lives here rather than in the build script because both the writer and the
 * staleness test need it, and two spellings of "how we serialize" differ by a
 * trailing newline sooner or later — which would make the test compare the
 * wrong thing while looking perfectly green.
 */
export const serializeAssetSchema = () => JSON.stringify(buildAssetSchema(), null, 2) + '\n';
/**
 * The published JSON Schema, as an object. Identical to
 * schema/gearbook-asset.schema.json; a test asserts that it is.
 */
export const ASSET_SCHEMA = buildAssetSchema();
const HEX16 = /^[0-9a-f]{16}$/;
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
/**
 * Check a whole asset. Structural rules AND the cross-file invariants that are
 * the actual reason this exists — a row can be individually well-formed and
 * still be part of a broken asset.
 */
export function validateAsset(input) {
    const issues = [];
    const add = (file, line, code, message) => issues.push({ file, line, code, message });
    const ids = new Map(); // `${kind}:${id}` -> name
    const names = new Set();
    for (const [file, rows, kind] of [
        ['cameras', input.cameras, 'camera'],
        ['lenses', input.lenses, 'lens'],
    ]) {
        rows.forEach((raw, i) => {
            const line = i + 1;
            const r = raw;
            if (!r || typeof r !== 'object')
                return add(file, line, 'row.not-object', 'row is not an object');
            if (!isStr(r.id) || !HEX16.test(r.id))
                add(file, line, 'id.shape', `id must be 16 hex chars, got ${JSON.stringify(r.id)}`);
            if (!isStr(r.name))
                add(file, line, 'name.missing', 'name is required');
            // The whole point of shipping it on every row: a consumer must never need
            // a fallback. An absent one here is a promise quietly broken.
            if (!isStr(r.recommended_name))
                add(file, line, 'recommended_name.missing', `recommended_name is required on every record (${String(r.name)})`);
            if (!CONFIDENCE.includes(r.confidence))
                add(file, line, 'confidence.enum', `confidence must be one of ${CONFIDENCE.join('|')}`);
            if (!r.data || typeof r.data !== 'object')
                add(file, line, 'data.missing', 'data object is required');
            if (isStr(r.id)) {
                const key = `${kind}:${r.id}`;
                if (ids.has(key))
                    add(file, line, 'id.duplicate', `duplicate id ${r.id}`);
                ids.set(key, String(r.name));
            }
            // `name` is the import UNIQUE key — a collision silently drops a record
            // on import rather than failing, which is the worst possible failure.
            if (isStr(r.name)) {
                const key = `${kind}:${String(r.name).toLowerCase()}`;
                if (names.has(key))
                    add(file, line, 'name.duplicate', `duplicate name ${r.name}`);
                names.add(key);
            }
            const mn = r.data?.market_names;
            if (mn !== undefined) {
                if (!Array.isArray(mn) || mn.length < 2) {
                    add(file, line, 'market_names.shape', 'market_names must list 2+ names or be absent');
                }
                else {
                    const primaries = mn.filter((m) => m?.primary);
                    if (primaries.length !== 1)
                        add(file, line, 'market_names.primary', `expected exactly 1 primary, got ${primaries.length}`);
                    else if (primaries[0].name !== r.name) {
                        add(file, line, 'market_names.primary-mismatch', `primary market name must equal the record name (${r.name})`);
                    }
                    for (const m of mn) {
                        if (!isStr(m?.name))
                            add(file, line, 'market_names.name', 'market entry missing name');
                        if (!MARKETS.includes(m?.market))
                            add(file, line, 'market_names.market', `unknown market ${JSON.stringify(m?.market)}`);
                    }
                }
            }
            // ── the type axes ────────────────────────────────────────────────────
            // Cameras only; a lens carrying them means a camera rule leaked onto the
            // wrong kind, which has happened before with market aliases.
            const data = (r.data ?? {});
            const bt = data.body_type;
            const tr = data.traits;
            if (kind === 'lens') {
                if (bt !== undefined)
                    add(file, line, 'body_type.on-lens', 'body_type is a camera field');
                if (tr !== undefined)
                    add(file, line, 'traits.on-lens', 'traits is a camera field');
                // ── mounts ────────────────────────────────────────────────────────
                const ms = data.mounts;
                if (ms !== undefined) {
                    if (!Array.isArray(ms) || ms.length === 0) {
                        add(file, line, 'mounts.shape', 'mounts must be a non-empty array or absent');
                    }
                    else {
                        if (new Set(ms.map(String)).size !== ms.length)
                            add(file, line, 'mounts.duplicate', 'a mount is listed twice');
                        for (const m of ms) {
                            if (!isStr(m))
                                add(file, line, 'mounts.value', 'mount entries must be non-empty strings');
                            // A single entry containing a comma means a SET leaked back in as
                            // a string — the exact defect this field exists to retire.
                            else if (String(m).includes(','))
                                add(file, line, 'mounts.joined', `mount ${JSON.stringify(m)} is a joined list, not one mount`);
                        }
                        // `mount` is this array joined. Deriving it from the array is what
                        // makes them incapable of disagreeing; this checks the producer
                        // actually did that rather than computing each separately.
                        if (data.mount !== undefined && data.mount !== ms.join(', ')) {
                            add(file, line, 'mount.derived-mismatch', `mount ${JSON.stringify(data.mount)} is not mounts.join(', ')`);
                        }
                    }
                }
            }
            else {
                if (data.mounts !== undefined)
                    add(file, line, 'mounts.on-camera', 'mounts is a lens field; a body has one lens_mount');
                if (bt !== undefined && !BODY_TYPES.includes(bt)) {
                    add(file, line, 'body_type.enum', `body_type ${JSON.stringify(bt)} is not in the vocabulary`);
                }
                if (tr !== undefined) {
                    if (!Array.isArray(tr) || tr.length === 0) {
                        add(file, line, 'traits.shape', 'traits must be a non-empty array or absent');
                    }
                    else {
                        const seen = new Set();
                        for (const t of tr) {
                            if (!TRAITS.includes(t))
                                add(file, line, 'traits.enum', `trait ${JSON.stringify(t)} is not in the vocabulary`);
                            if (seen.has(String(t)))
                                add(file, line, 'traits.duplicate', `trait ${JSON.stringify(t)} listed twice`);
                            seen.add(String(t));
                        }
                        // Sorted on the wire so a diff of two asset builds shows real
                        // changes, not reordering.
                        const sorted = [...tr].map(String).sort();
                        if (sorted.join(' ') !== tr.map(String).join(' ')) {
                            add(file, line, 'traits.unsorted', 'traits must be sorted');
                        }
                    }
                }
                // The deprecated `folding` boolean and the `folding` trait are two
                // spellings of one fact for as long as both ship. Disagreeing is the
                // original defect wearing new clothes — 26 records said `folder` with
                // folding=0 before the decomposition and nobody noticed for months.
                // Only once the axes ship on a record: a pre-decomposition asset has
                // `folding` and no `traits`, and that is not a contradiction, it is the
                // state we are migrating out of.
                const hasTrait = Array.isArray(tr) && tr.includes('folding');
                if (tr !== undefined && data.folding !== undefined && data.folding !== null) {
                    const flag = data.folding === 1 || data.folding === true;
                    if (flag !== hasTrait) {
                        add(file, line, 'folding.contradiction', `folding=${JSON.stringify(data.folding)} but traits ${hasTrait ? 'has' : 'lacks'} "folding"`);
                    }
                }
            }
        });
    }
    // ── aliases ───────────────────────────────────────────────────────────────
    const aliasesByRecord = new Map();
    input.aliases.forEach((raw, i) => {
        const line = i + 1;
        const a = raw;
        if (!a || typeof a !== 'object')
            return add('aliases', line, 'row.not-object', 'row is not an object');
        if (!isStr(a.alias))
            add('aliases', line, 'alias.missing', 'alias is required');
        if (a.gearbook_kind !== 'camera' && a.gearbook_kind !== 'lens')
            add('aliases', line, 'kind.enum', 'gearbook_kind must be camera|lens');
        // v1 renamed this from `gearbook_slug`; catch a stale producer loudly
        if ('gearbook_slug' in a)
            add('aliases', line, 'alias.legacy-slug', 'gearbook_slug was renamed to gearbook_id in contract v1');
        if (!isStr(a.gearbook_id) || !HEX16.test(a.gearbook_id))
            add('aliases', line, 'alias.id', 'gearbook_id must be 16 hex chars');
        if (!ALIAS_VIA.includes(a.via))
            add('aliases', line, 'alias.via', `via must be one of ${ALIAS_VIA.join('|')}`);
        if (a.market !== undefined && !MARKETS.includes(a.market))
            add('aliases', line, 'alias.market', `unknown market ${JSON.stringify(a.market)}`);
        // a market-tagged alias that is not a market alias is a mislabel
        if (a.market !== undefined && a.via !== 'market')
            add('aliases', line, 'alias.market-via', `market tag on a via=${String(a.via)} alias`);
        // A market alias is a NAME a camera was sold under. Two things it can
        // never be:
        //  - a multi-name label. "Canon Photura/Epoca/Photura" was produced by
        //    rewriting one side of an already-merged name and leaving the rest;
        //    nobody types it and no camera is called it.
        //  - attached to a lens. Cross-market naming is a camera phenomenon here;
        //    a lens market alias means a camera rule leaked onto the wrong kind
        //    (it produced "Minolta RF Rokkor-X-570 mm f/8" from the X-570 body).
        if (a.via === 'market' && /[/;]/.test(String(a.alias))) {
            add('aliases', line, 'alias.market-multiname', `market alias "${String(a.alias)}" is a multi-name label`);
        }
        if (a.via === 'market' && a.gearbook_kind === 'lens') {
            add('aliases', line, 'alias.market-lens', `lens carries a market alias "${String(a.alias)}"`);
        }
        const key = `${String(a.gearbook_kind)}:${String(a.gearbook_id)}`;
        if (isStr(a.gearbook_id) && !ids.has(key))
            add('aliases', line, 'alias.orphan', `alias "${String(a.alias)}" points at no record`);
        if (!aliasesByRecord.has(key))
            aliasesByRecord.set(key, new Set());
        aliasesByRecord.get(key).add(String(a.alias).toLowerCase());
    });
    // Every market name must be reachable by typing it. A market_names entry with
    // no alias row is a name we claim the camera has and cannot then find — the
    // exact failure the cross-market work existed to remove.
    for (const [file, rows, kind] of [
        ['cameras', input.cameras, 'camera'],
        ['lenses', input.lenses, 'lens'],
    ]) {
        rows.forEach((raw, i) => {
            const r = raw;
            for (const m of r?.data?.market_names ?? []) {
                if (!aliasesByRecord.get(`${kind}:${r.id}`)?.has(m.name.toLowerCase())) {
                    add(file, i + 1, 'market_name.unreachable', `market name "${m.name}" has no alias row`);
                }
            }
        });
    }
    // ── redirects ─────────────────────────────────────────────────────────────
    // A redirect table has to be a FUNCTION. Two rows sharing a from_id give a
    // stale link two destinations, and every resolver is last-writer-wins, so it
    // silently picks by emission order — "Nikon Nikomat" resolved to the
    // Nikkormat FT purely because that row came second.
    const redirectSources = new Map();
    for (const raw of input.redirects ?? []) {
        const r = raw;
        const k = `${String(r?.gearbook_kind)}:${String(r?.from_id)}`;
        if (!redirectSources.has(k))
            redirectSources.set(k, new Set());
        redirectSources.get(k).add(String(r?.to_id));
    }
    for (const [k, targets] of redirectSources) {
        if (targets.size > 1)
            add('redirects', 0, 'redirect.ambiguous', `${k} redirects to ${targets.size} different records`);
    }
    for (const [i, raw] of (input.redirects ?? []).entries()) {
        const line = i + 1;
        const r = raw;
        if (!r || typeof r !== 'object') {
            add('redirects', line, 'row.not-object', 'row is not an object');
            continue;
        }
        for (const f of ['from_id', 'from_name', 'to_id', 'to_name']) {
            if (!isStr(r[f]))
                add('redirects', line, 'redirect.field', `${f} is required`);
        }
        if (r.gearbook_kind !== 'camera' && r.gearbook_kind !== 'lens')
            add('redirects', line, 'redirect.kind', 'gearbook_kind must be camera|lens');
        if (r.from_id === r.to_id)
            add('redirects', line, 'redirect.self', `${String(r.from_name)} redirects to itself`);
        // A redirect exists so a stored id keeps resolving. One pointing nowhere is
        // worse than none: the consumer follows it and lands on nothing.
        if (!ids.has(`${String(r.gearbook_kind)}:${String(r.to_id)}`)) {
            add('redirects', line, 'redirect.dangling', `${String(r.from_name)} -> ${String(r.to_name)}: target is not in the asset`);
        }
        if (ids.has(`${String(r.gearbook_kind)}:${String(r.from_id)}`)) {
            add('redirects', line, 'redirect.live-source', `${String(r.from_name)} is redirected yet still a live record`);
        }
    }
    return {
        ok: issues.length === 0,
        contract: ASSET_CONTRACT,
        counts: {
            cameras: input.cameras.length,
            lenses: input.lenses.length,
            aliases: input.aliases.length,
            redirects: (input.redirects ?? []).length,
        },
        issues,
    };
}
/** Render a result for a terminal — used by the forge gate and by CI. */
export function formatValidation(r, label = 'gearbook asset') {
    const counts = Object.entries(r.counts).map(([k, v]) => `${k}:${v}`).join('  ');
    if (r.ok)
        return `✓ ${label} satisfies contract v${r.contract}  (${counts})`;
    const byCode = new Map();
    for (const i of r.issues)
        byCode.set(i.code, (byCode.get(i.code) ?? 0) + 1);
    const lines = [
        `✗ ${label} FAILS contract v${r.contract} — ${r.issues.length} issue(s)  (${counts})`,
        ...[...byCode.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `    ${String(n).padStart(6)}  ${c}`),
        '',
        ...r.issues.slice(0, 15).map((i) => `    ${i.file}:${i.line}  ${i.code}  ${i.message}`),
    ];
    if (r.issues.length > 15)
        lines.push(`    … and ${r.issues.length - 15} more`);
    return lines.join('\n');
}
//# sourceMappingURL=schema.js.map