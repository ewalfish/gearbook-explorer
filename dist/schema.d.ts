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
export declare const MARKETS: readonly ["us", "intl", "eu", "jp"];
export type Market = (typeof MARKETS)[number];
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
export declare const ALIAS_VIA: readonly ["name", "market", "superseded", "shorthand", "punctuation", "correction", "maker", "ring"];
export type AliasVia = (typeof ALIAS_VIA)[number];
export declare const CONFIDENCE: readonly ["high", "medium", "low"];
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
export declare const TAKES_VIA: readonly ["adapter", "back", "insert", "mask", "respool"];
export type TakesVia = (typeof TAKES_VIA)[number];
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
export declare const BODY_TYPES: readonly ["slr", "tlr", "pseudo-tlr", "rangefinder", "viewfinder", "view", "box", "screen-only", "bridge", "mirrorless", "pinhole", "other"];
export type BodyType = (typeof BODY_TYPES)[number];
/**
 * Display label for each BODY_TYPES value. Ships with the vocabulary rather
 * than living app-side because every consumer was hand-rolling this exact
 * map — camera-inventory's storefront kept its own copy
 * (`lib/specs/vocabulary.ts`) that had to be kept in sync by hand across
 * repos. The label IS part of the vocabulary's contract: a new value with no
 * corresponding label is as broken as a value outside BODY_TYPES, which is
 * what the contract test below checks.
 */
export declare const BODY_TYPE_LABELS: Readonly<Record<BodyType, string>>;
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
export declare const TRAITS: readonly ["folding", "subminiature", "panoramic", "stereo", "press", "aerial", "detective", "movie", "underwater", "toy", "magazine", "instant-print", "motorized", "point-and-shoot", "compact"];
export type Trait = (typeof TRAITS)[number];
/** Display label for each TRAITS value. See BODY_TYPE_LABELS for why these ship with the vocab. */
export declare const TRAIT_LABELS: Readonly<Record<Trait, string>>;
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
export declare const MOUNTS_FIELD = "mounts";
/** What the image is captured ON. Selects which carrier/image pair is populated. */
export declare const MEDIUMS: readonly ["film", "instant", "digital", "plate", "other"];
export type Medium = (typeof MEDIUMS)[number];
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
export declare const FORMATS: readonly ["35mm", "120", "220", "620", "616", "116", "117", "127", "126", "110", "828", "APS", "disc", "8mm", "Super 8", "9.5mm", "11.5mm", "16mm", "17.5mm", "20mm", "70mm", "Bolta", "101", "103", "104", "105", "118", "122", "123", "124", "125", "129", "130", "Rapid", "Karat", "Minox", "Hit", "Film Pack", "Kodak Instant", "sheet", "plate", "roll-other", "Instax Mini", "Instax Square", "Instax Wide", "Polaroid 600", "Polaroid SX-70", "Polaroid i-Type", "Polaroid Spectra", "Polaroid pack film (100)", "Polaroid roll film (Type 40)", "ZINK (Zero-Ink)", "digital", "other"];
export type Format = (typeof FORMATS)[number];
/** How the shutter is built. */
export declare const SHUTTER_TYPES: readonly ["focal-plane", "leaf", "electronic", "rotary", "guillotine", "other"];
export type ShutterType = (typeof SHUTTER_TYPES)[number];
/**
 * The meter's CELL, or `TTL` for where it reads. A value here implies
 * `metered: 1`; `metered` may be 1 with no meter_type when a source says
 * "metered" without saying how.
 */
export declare const METER_TYPES: readonly ["selenium", "CdS", "SPD", "silicon", "TTL", "other"];
export type MeterType = (typeof METER_TYPES)[number];
/**
 * Digital sensor CONSTRUCTION — orthogonal to size class. A full-frame sensor
 * can be CCD or CMOS; a CCD can be full-frame or 1/2.3in.
 *
 * Fuji's generations ("Super CCD HR", "Super CCD SR") fold to one `Super CCD`:
 * the suffix is a generation, not a technology, and shipping each spelling made
 * one fact look like four.
 */
export declare const SENSOR_TECHS: readonly ["CCD", "CMOS", "BSI-CMOS", "Live-MOS", "NMOS", "Super CCD", "LBCAST", "Foveon", "other"];
export type SensorTech = (typeof SENSOR_TECHS)[number];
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
export declare const SENSOR_FORMATS: readonly ["full-frame", "APS-H", "APS-C", "Four-Thirds", "1-inch", "medium-format-digital", "other"];
export type SensorFormat = (typeof SENSOR_FORMATS)[number];
/** Canonical form of a video-tube sensor class: `N/Min`, no trailing zeros. */
export declare const SENSOR_FORMAT_PATTERN = "^[0-9]+(\\.[0-9]+)?/[0-9]+(\\.[0-9]+)?in$";
/** Canonical form of `sensor_size`: `W×H mm`, U+00D7, long edge first. */
export declare const SENSOR_SIZE_PATTERN = "^[0-9]+(\\.[0-9]+)?\u00D7[0-9]+(\\.[0-9]+)? mm$";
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
export declare const EXPOSURE_MODES: readonly ["manual", "semi-auto", "aperture-priority", "shutter-priority", "program", "auto", "bulb"];
export type ExposureMode = (typeof EXPOSURE_MODES)[number];
/** Prime, zoom, or neither. Applies to lens records AND to a camera's `fixed_lens`. */
export declare const LENS_TYPES: readonly ["prime", "zoom", "other"];
export type LensType = (typeof LENS_TYPES)[number];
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
export declare const CAMERA_TYPES: readonly ["slr", "dslr", "tlr", "pseudo-tlr", "rangefinder", "viewfinder", "point-and-shoot", "mirrorless", "bridge", "folder", "box", "view", "press", "pinhole", "instant", "stereo", "subminiature", "panoramic", "movie", "aerial", "underwater", "detective", "toy", "magazine", "other"];
export type CameraType = (typeof CAMERA_TYPES)[number];
/**
 * Current contract version — the BREAKING one. Bumped only when a consumer must
 * change code to keep working. Equal to the published schema's major.
 */
export declare const ASSET_CONTRACT = 1;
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
export declare const SCHEMA_VERSION = "1.1.0";
/** Release date of SCHEMA_VERSION, ISO 8601. Must match its CHANGELOG entry. */
export declare const SCHEMA_RELEASED = "2026-12-17";
/** Where the published schema is served. The `$id` of the generated document. */
export declare const SCHEMA_BASE_URL = "https://ewalfish.github.io/gearbook-explorer/schema";
export interface ValidationIssue {
    file: 'cameras' | 'lenses' | 'aliases' | 'redirects';
    line: number;
    /** Stable machine-readable code, so a gate can allow-list a known-soft one. */
    code: string;
    message: string;
}
export interface ValidationResult {
    ok: boolean;
    contract: number;
    counts: Record<string, number>;
    issues: ValidationIssue[];
}
/**
 * Build the published JSON Schema document.
 *
 * Deterministic — same constants in, byte-identical document out. That is what
 * lets a test compare the committed file against a fresh build and catch a
 * stale artifact, which is the exact failure mode that shipped a wrong
 * `dist/schema.js` for two releases.
 */
export declare function buildAssetSchema(): {
    $schema: string;
    $id: string;
    title: string;
    description: string;
    'x-gearbook': {
        schemaVersion: string;
        released: string;
        assetContract: number;
        changelog: string;
        versioning: string;
        files: {
            'cameras.jsonl': {
                $ref: string;
                description: string;
            };
            'lenses.jsonl': {
                $ref: string;
                description: string;
            };
            'aliases.jsonl': {
                $ref: string;
                description: string;
            };
            'redirects.jsonl': {
                $ref: string;
                description: string;
            };
        };
        invariants: string[];
    };
    $defs: {
        camera: {
            title: string;
            allOf: {
                $ref: string;
            }[];
            properties: {
                data: {
                    $ref: string;
                };
            };
        };
        lens: {
            title: string;
            allOf: {
                $ref: string;
            }[];
            properties: {
                data: {
                    $ref: string;
                };
            };
        };
        envelope: {
            type: string;
            required: string[];
            properties: {
                id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                recommended_name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                gearbook_version: {
                    type: string;
                    pattern: string;
                    description: string;
                };
                confidence: {
                    enum: ("high" | "medium" | "low")[];
                    description: string;
                };
                data: {
                    type: string;
                };
            };
        };
        camera_data: {
            type: string;
            description: string;
            properties: {
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                manufacturer: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                country: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                year_introduced: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                year_discontinued: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                weight_g: {
                    type: string;
                    minimum: number;
                    description: string;
                };
                manual_url: {
                    type: string;
                    format: string;
                    pattern: string;
                    description: string;
                };
                variants: {
                    $ref: string;
                };
                market_names: {
                    $ref: string;
                };
                medium: {
                    enum: ("film" | "other" | "instant" | "digital" | "plate")[];
                    description: string;
                };
                format: {
                    enum: ("126" | "110" | "620" | "828" | "127" | "116" | "117" | "APS" | "disc" | "120" | "other" | "digital" | "plate" | "35mm" | "220" | "616" | "8mm" | "Super 8" | "9.5mm" | "11.5mm" | "16mm" | "17.5mm" | "20mm" | "70mm" | "Bolta" | "101" | "103" | "104" | "105" | "118" | "122" | "123" | "124" | "125" | "129" | "130" | "Rapid" | "Karat" | "Minox" | "Hit" | "Film Pack" | "Kodak Instant" | "sheet" | "roll-other" | "Instax Mini" | "Instax Square" | "Instax Wide" | "Polaroid 600" | "Polaroid SX-70" | "Polaroid i-Type" | "Polaroid Spectra" | "Polaroid pack film (100)" | "Polaroid roll film (Type 40)" | "ZINK (Zero-Ink)")[];
                    description: string;
                };
                frame_size: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                also_takes: {
                    $ref: string;
                };
                sensor_format: {
                    description: string;
                    anyOf: ({
                        enum: ("other" | "full-frame" | "APS-H" | "APS-C" | "Four-Thirds" | "1-inch" | "medium-format-digital")[];
                        type?: undefined;
                        pattern?: undefined;
                    } | {
                        type: string;
                        pattern: string;
                        enum?: undefined;
                    })[];
                    examples: string[];
                };
                sensor_size: {
                    type: string;
                    pattern: string;
                    description: string;
                    examples: string[];
                };
                sensor_tech: {
                    enum: ("other" | "CCD" | "CMOS" | "BSI-CMOS" | "Live-MOS" | "NMOS" | "Super CCD" | "LBCAST" | "Foveon")[];
                    description: string;
                };
                sensor_resolution_mp: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                body_type: {
                    enum: ("rangefinder" | "slr" | "tlr" | "pseudo-tlr" | "viewfinder" | "view" | "box" | "screen-only" | "bridge" | "mirrorless" | "pinhole" | "other")[];
                    description: string;
                };
                traits: {
                    type: string;
                    minItems: number;
                    uniqueItems: boolean;
                    items: {
                        enum: ("compact" | "panoramic" | "folding" | "subminiature" | "stereo" | "press" | "aerial" | "detective" | "movie" | "underwater" | "toy" | "magazine" | "instant-print" | "motorized" | "point-and-shoot")[];
                    };
                    description: string;
                };
                camera_type: {
                    enum: ("rangefinder" | "slr" | "dslr" | "tlr" | "panoramic" | "pseudo-tlr" | "viewfinder" | "view" | "box" | "bridge" | "mirrorless" | "pinhole" | "other" | "subminiature" | "stereo" | "press" | "aerial" | "detective" | "movie" | "underwater" | "toy" | "magazine" | "point-and-shoot" | "instant" | "folder")[];
                    deprecated: boolean;
                    description: string;
                };
                folding: {
                    deprecated: boolean;
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                lens_mount: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                fixed_lens: {
                    $ref: string;
                };
                shutter_type: {
                    enum: ("other" | "focal-plane" | "leaf" | "electronic" | "rotary" | "guillotine")[];
                };
                shutter_speeds: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                metered: {
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                meter_type: {
                    enum: ("other" | "selenium" | "CdS" | "SPD" | "silicon" | "TTL")[];
                    description: string;
                };
                exposure_modes: {
                    type: string;
                    uniqueItems: boolean;
                    items: {
                        enum: ("auto" | "manual" | "semi-auto" | "aperture-priority" | "shutter-priority" | "program" | "bulb")[];
                    };
                    description: string;
                };
                iso_manual_range: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                dx_coding: {
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                dx_range: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                batteries: {
                    type: string;
                    items: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    description: string;
                    examples: string[][];
                };
            };
        };
        lens_data: {
            type: string;
            description: string;
            properties: {
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                manufacturer: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                year_introduced: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                year_discontinued: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                weight_g: {
                    type: string;
                    minimum: number;
                    description: string;
                };
                variants: {
                    $ref: string;
                };
                mounts: {
                    type: string;
                    minItems: number;
                    uniqueItems: boolean;
                    items: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    description: string;
                    examples: string[][];
                };
                mount: {
                    deprecated: boolean;
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                focal_length: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                focal_min_mm: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                focal_max_mm: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                lens_type: {
                    enum: ("zoom" | "prime" | "other")[];
                };
                max_aperture: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                min_aperture: {
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                filter_size: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                elements_groups: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                min_focus: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
            };
        };
        fixed_lens: {
            type: string;
            title: string;
            description: string;
            properties: {
                name: {
                    type: string[];
                };
                focal_length: {
                    type: string[];
                };
                focal_min_mm: {
                    type: string[];
                };
                focal_max_mm: {
                    type: string[];
                };
                max_aperture: {
                    type: string[];
                };
                min_aperture: {
                    type: string[];
                };
                lens_type: {
                    anyOf: ({
                        enum: ("zoom" | "prime" | "other")[];
                        type?: undefined;
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                filter_size: {
                    type: string[];
                };
                elements_groups: {
                    type: string[];
                };
            };
        };
        also_takes: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    format: {
                        enum: ("126" | "110" | "620" | "828" | "127" | "116" | "117" | "APS" | "disc" | "120" | "other" | "digital" | "plate" | "35mm" | "220" | "616" | "8mm" | "Super 8" | "9.5mm" | "11.5mm" | "16mm" | "17.5mm" | "20mm" | "70mm" | "Bolta" | "101" | "103" | "104" | "105" | "118" | "122" | "123" | "124" | "125" | "129" | "130" | "Rapid" | "Karat" | "Minox" | "Hit" | "Film Pack" | "Kodak Instant" | "sheet" | "roll-other" | "Instax Mini" | "Instax Square" | "Instax Wide" | "Polaroid 600" | "Polaroid SX-70" | "Polaroid i-Type" | "Polaroid Spectra" | "Polaroid pack film (100)" | "Polaroid roll film (Type 40)" | "ZINK (Zero-Ink)")[];
                    };
                    frame_size: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    via: {
                        enum: ("adapter" | "back" | "insert" | "mask" | "respool")[];
                        description: string;
                    };
                };
            };
        };
        market_names: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    name: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    market: {
                        enum: ("us" | "intl" | "eu" | "jp")[];
                    };
                    primary: {
                        const: boolean;
                        description: string;
                    };
                };
            };
        };
        variant_list: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    name: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    tell: {
                        description: string;
                        type: "string";
                        minLength: 1;
                    };
                    premium: {
                        type: string;
                        description: string;
                    };
                };
            };
        };
        alias: {
            type: string;
            title: string;
            description: string;
            required: string[];
            additionalProperties: boolean;
            properties: {
                alias: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                gearbook_kind: {
                    enum: string[];
                };
                gearbook_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                via: {
                    enum: ("name" | "market" | "superseded" | "shorthand" | "punctuation" | "correction" | "maker" | "ring")[];
                    description: string;
                };
                market: {
                    enum: ("us" | "intl" | "eu" | "jp")[];
                    description: string;
                };
            };
        };
        redirect: {
            type: string;
            title: string;
            description: string;
            required: string[];
            additionalProperties: boolean;
            properties: {
                from_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                from_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                gearbook_kind: {
                    enum: string[];
                };
                to_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                to_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
            };
        };
    };
};
/**
 * The canonical serialization of the published schema — the exact bytes of
 * schema/gearbook-asset.schema.json.
 *
 * It lives here rather than in the build script because both the writer and the
 * staleness test need it, and two spellings of "how we serialize" differ by a
 * trailing newline sooner or later — which would make the test compare the
 * wrong thing while looking perfectly green.
 */
export declare const serializeAssetSchema: () => string;
/**
 * The published JSON Schema, as an object. Identical to
 * schema/gearbook-asset.schema.json; a test asserts that it is.
 */
export declare const ASSET_SCHEMA: {
    $schema: string;
    $id: string;
    title: string;
    description: string;
    'x-gearbook': {
        schemaVersion: string;
        released: string;
        assetContract: number;
        changelog: string;
        versioning: string;
        files: {
            'cameras.jsonl': {
                $ref: string;
                description: string;
            };
            'lenses.jsonl': {
                $ref: string;
                description: string;
            };
            'aliases.jsonl': {
                $ref: string;
                description: string;
            };
            'redirects.jsonl': {
                $ref: string;
                description: string;
            };
        };
        invariants: string[];
    };
    $defs: {
        camera: {
            title: string;
            allOf: {
                $ref: string;
            }[];
            properties: {
                data: {
                    $ref: string;
                };
            };
        };
        lens: {
            title: string;
            allOf: {
                $ref: string;
            }[];
            properties: {
                data: {
                    $ref: string;
                };
            };
        };
        envelope: {
            type: string;
            required: string[];
            properties: {
                id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                recommended_name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                gearbook_version: {
                    type: string;
                    pattern: string;
                    description: string;
                };
                confidence: {
                    enum: ("high" | "medium" | "low")[];
                    description: string;
                };
                data: {
                    type: string;
                };
            };
        };
        camera_data: {
            type: string;
            description: string;
            properties: {
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                manufacturer: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                country: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                year_introduced: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                year_discontinued: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                weight_g: {
                    type: string;
                    minimum: number;
                    description: string;
                };
                manual_url: {
                    type: string;
                    format: string;
                    pattern: string;
                    description: string;
                };
                variants: {
                    $ref: string;
                };
                market_names: {
                    $ref: string;
                };
                medium: {
                    enum: ("film" | "other" | "instant" | "digital" | "plate")[];
                    description: string;
                };
                format: {
                    enum: ("126" | "110" | "620" | "828" | "127" | "116" | "117" | "APS" | "disc" | "120" | "other" | "digital" | "plate" | "35mm" | "220" | "616" | "8mm" | "Super 8" | "9.5mm" | "11.5mm" | "16mm" | "17.5mm" | "20mm" | "70mm" | "Bolta" | "101" | "103" | "104" | "105" | "118" | "122" | "123" | "124" | "125" | "129" | "130" | "Rapid" | "Karat" | "Minox" | "Hit" | "Film Pack" | "Kodak Instant" | "sheet" | "roll-other" | "Instax Mini" | "Instax Square" | "Instax Wide" | "Polaroid 600" | "Polaroid SX-70" | "Polaroid i-Type" | "Polaroid Spectra" | "Polaroid pack film (100)" | "Polaroid roll film (Type 40)" | "ZINK (Zero-Ink)")[];
                    description: string;
                };
                frame_size: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                also_takes: {
                    $ref: string;
                };
                sensor_format: {
                    description: string;
                    anyOf: ({
                        enum: ("other" | "full-frame" | "APS-H" | "APS-C" | "Four-Thirds" | "1-inch" | "medium-format-digital")[];
                        type?: undefined;
                        pattern?: undefined;
                    } | {
                        type: string;
                        pattern: string;
                        enum?: undefined;
                    })[];
                    examples: string[];
                };
                sensor_size: {
                    type: string;
                    pattern: string;
                    description: string;
                    examples: string[];
                };
                sensor_tech: {
                    enum: ("other" | "CCD" | "CMOS" | "BSI-CMOS" | "Live-MOS" | "NMOS" | "Super CCD" | "LBCAST" | "Foveon")[];
                    description: string;
                };
                sensor_resolution_mp: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                body_type: {
                    enum: ("rangefinder" | "slr" | "tlr" | "pseudo-tlr" | "viewfinder" | "view" | "box" | "screen-only" | "bridge" | "mirrorless" | "pinhole" | "other")[];
                    description: string;
                };
                traits: {
                    type: string;
                    minItems: number;
                    uniqueItems: boolean;
                    items: {
                        enum: ("compact" | "panoramic" | "folding" | "subminiature" | "stereo" | "press" | "aerial" | "detective" | "movie" | "underwater" | "toy" | "magazine" | "instant-print" | "motorized" | "point-and-shoot")[];
                    };
                    description: string;
                };
                camera_type: {
                    enum: ("rangefinder" | "slr" | "dslr" | "tlr" | "panoramic" | "pseudo-tlr" | "viewfinder" | "view" | "box" | "bridge" | "mirrorless" | "pinhole" | "other" | "subminiature" | "stereo" | "press" | "aerial" | "detective" | "movie" | "underwater" | "toy" | "magazine" | "point-and-shoot" | "instant" | "folder")[];
                    deprecated: boolean;
                    description: string;
                };
                folding: {
                    deprecated: boolean;
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                lens_mount: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                fixed_lens: {
                    $ref: string;
                };
                shutter_type: {
                    enum: ("other" | "focal-plane" | "leaf" | "electronic" | "rotary" | "guillotine")[];
                };
                shutter_speeds: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                metered: {
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                meter_type: {
                    enum: ("other" | "selenium" | "CdS" | "SPD" | "silicon" | "TTL")[];
                    description: string;
                };
                exposure_modes: {
                    type: string;
                    uniqueItems: boolean;
                    items: {
                        enum: ("auto" | "manual" | "semi-auto" | "aperture-priority" | "shutter-priority" | "program" | "bulb")[];
                    };
                    description: string;
                };
                iso_manual_range: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                dx_coding: {
                    description: string;
                    type: "integer";
                    enum: readonly [0, 1];
                };
                dx_range: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                batteries: {
                    type: string;
                    items: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    description: string;
                    examples: string[][];
                };
            };
        };
        lens_data: {
            type: string;
            description: string;
            properties: {
                name: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                manufacturer: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                year_introduced: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                year_discontinued: {
                    type: string;
                    minimum: number;
                    maximum: number;
                };
                weight_g: {
                    type: string;
                    minimum: number;
                    description: string;
                };
                variants: {
                    $ref: string;
                };
                mounts: {
                    type: string;
                    minItems: number;
                    uniqueItems: boolean;
                    items: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    description: string;
                    examples: string[][];
                };
                mount: {
                    deprecated: boolean;
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                focal_length: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                focal_min_mm: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                focal_max_mm: {
                    type: string;
                    exclusiveMinimum: number;
                    description: string;
                };
                lens_type: {
                    enum: ("zoom" | "prime" | "other")[];
                };
                max_aperture: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                min_aperture: {
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                filter_size: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                elements_groups: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
                min_focus: {
                    description: string;
                    examples: string[];
                    type: "string";
                    minLength: 1;
                };
            };
        };
        fixed_lens: {
            type: string;
            title: string;
            description: string;
            properties: {
                name: {
                    type: string[];
                };
                focal_length: {
                    type: string[];
                };
                focal_min_mm: {
                    type: string[];
                };
                focal_max_mm: {
                    type: string[];
                };
                max_aperture: {
                    type: string[];
                };
                min_aperture: {
                    type: string[];
                };
                lens_type: {
                    anyOf: ({
                        enum: ("zoom" | "prime" | "other")[];
                        type?: undefined;
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                filter_size: {
                    type: string[];
                };
                elements_groups: {
                    type: string[];
                };
            };
        };
        also_takes: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    format: {
                        enum: ("126" | "110" | "620" | "828" | "127" | "116" | "117" | "APS" | "disc" | "120" | "other" | "digital" | "plate" | "35mm" | "220" | "616" | "8mm" | "Super 8" | "9.5mm" | "11.5mm" | "16mm" | "17.5mm" | "20mm" | "70mm" | "Bolta" | "101" | "103" | "104" | "105" | "118" | "122" | "123" | "124" | "125" | "129" | "130" | "Rapid" | "Karat" | "Minox" | "Hit" | "Film Pack" | "Kodak Instant" | "sheet" | "roll-other" | "Instax Mini" | "Instax Square" | "Instax Wide" | "Polaroid 600" | "Polaroid SX-70" | "Polaroid i-Type" | "Polaroid Spectra" | "Polaroid pack film (100)" | "Polaroid roll film (Type 40)" | "ZINK (Zero-Ink)")[];
                    };
                    frame_size: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    via: {
                        enum: ("adapter" | "back" | "insert" | "mask" | "respool")[];
                        description: string;
                    };
                };
            };
        };
        market_names: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    name: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    market: {
                        enum: ("us" | "intl" | "eu" | "jp")[];
                    };
                    primary: {
                        const: boolean;
                        description: string;
                    };
                };
            };
        };
        variant_list: {
            type: string;
            minItems: number;
            title: string;
            description: string;
            items: {
                type: string;
                required: string[];
                additionalProperties: boolean;
                properties: {
                    name: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    tell: {
                        description: string;
                        type: "string";
                        minLength: 1;
                    };
                    premium: {
                        type: string;
                        description: string;
                    };
                };
            };
        };
        alias: {
            type: string;
            title: string;
            description: string;
            required: string[];
            additionalProperties: boolean;
            properties: {
                alias: {
                    description: string;
                    type: "string";
                    minLength: 1;
                };
                gearbook_kind: {
                    enum: string[];
                };
                gearbook_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                via: {
                    enum: ("name" | "market" | "superseded" | "shorthand" | "punctuation" | "correction" | "maker" | "ring")[];
                    description: string;
                };
                market: {
                    enum: ("us" | "intl" | "eu" | "jp")[];
                    description: string;
                };
            };
        };
        redirect: {
            type: string;
            title: string;
            description: string;
            required: string[];
            additionalProperties: boolean;
            properties: {
                from_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                from_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                gearbook_kind: {
                    enum: string[];
                };
                to_id: {
                    description: string;
                    type: "string";
                    pattern: "^[0-9a-f]{16}$";
                };
                to_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
            };
        };
    };
};
export interface AssetInput {
    cameras: unknown[];
    lenses: unknown[];
    aliases: unknown[];
    redirects?: unknown[];
}
/**
 * Check a whole asset. Structural rules AND the cross-file invariants that are
 * the actual reason this exists — a row can be individually well-formed and
 * still be part of a broken asset.
 */
export declare function validateAsset(input: AssetInput): ValidationResult;
/** Render a result for a terminal — used by the forge gate and by CI. */
export declare function formatValidation(r: ValidationResult, label?: string): string;
//# sourceMappingURL=schema.d.ts.map