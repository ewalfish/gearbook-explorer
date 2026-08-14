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
 */
export declare const ALIAS_VIA: readonly ["name", "market", "superseded", "shorthand", "punctuation", "correction", "maker"];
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
/** Current contract version. Bumped only by a breaking asset change. */
export declare const ASSET_CONTRACT = 1;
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
/** JSON Schema for the row shapes, for editors and external tooling. */
export declare const ASSET_SCHEMA: {
    readonly $schema: "https://json-schema.org/draft/2020-12/schema";
    readonly title: "Gearbook asset contract v1";
    readonly $defs: {
        readonly record: {
            readonly type: "object";
            readonly required: readonly ["id", "name", "recommended_name", "gearbook_version", "confidence", "data"];
            readonly properties: {
                readonly id: {
                    readonly type: "string";
                    readonly pattern: "^[0-9a-f]{16}$";
                };
                readonly name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                readonly recommended_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                readonly gearbook_version: {
                    readonly type: "string";
                    readonly pattern: "^\\d{4}-\\d{2}-\\d{2}$";
                };
                readonly confidence: {
                    readonly enum: readonly ["high", "medium", "low"];
                };
                readonly data: {
                    readonly type: "object";
                    readonly properties: {
                        readonly also_takes: {
                            readonly type: "array";
                            readonly minItems: 1;
                            readonly items: {
                                readonly type: "object";
                                readonly required: readonly ["format"];
                                readonly additionalProperties: false;
                                readonly properties: {
                                    readonly format: {
                                        readonly type: "string";
                                        readonly minLength: 1;
                                    };
                                    readonly frame_size: {
                                        readonly type: "string";
                                        readonly minLength: 1;
                                    };
                                    readonly via: {
                                        readonly enum: readonly ["adapter", "back", "insert", "mask", "respool"];
                                    };
                                };
                            };
                        };
                        readonly body_type: {
                            readonly enum: readonly ["slr", "tlr", "pseudo-tlr", "rangefinder", "viewfinder", "view", "box", "screen-only", "bridge", "mirrorless", "pinhole", "other"];
                        };
                        readonly traits: {
                            readonly type: "array";
                            readonly minItems: 1;
                            readonly uniqueItems: true;
                            readonly items: {
                                readonly enum: readonly ["folding", "subminiature", "panoramic", "stereo", "press", "aerial", "detective", "movie", "underwater", "toy", "magazine", "instant-print", "motorized", "point-and-shoot", "compact"];
                            };
                        };
                        readonly mounts: {
                            readonly type: "array";
                            readonly minItems: 1;
                            readonly uniqueItems: true;
                            readonly items: {
                                readonly type: "string";
                                readonly minLength: 1;
                            };
                        };
                        readonly market_names: {
                            readonly type: "array";
                            readonly minItems: 2;
                            readonly items: {
                                readonly type: "object";
                                readonly required: readonly ["name", "market"];
                                readonly additionalProperties: false;
                                readonly properties: {
                                    readonly name: {
                                        readonly type: "string";
                                    };
                                    readonly market: {
                                        readonly enum: readonly ["us", "intl", "eu", "jp"];
                                    };
                                    readonly primary: {
                                        readonly const: true;
                                    };
                                };
                            };
                        };
                    };
                };
            };
        };
        readonly alias: {
            readonly type: "object";
            readonly required: readonly ["alias", "gearbook_kind", "gearbook_id", "via"];
            readonly additionalProperties: false;
            readonly properties: {
                readonly alias: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                readonly gearbook_kind: {
                    readonly enum: readonly ["camera", "lens"];
                };
                readonly gearbook_id: {
                    readonly type: "string";
                    readonly pattern: "^[0-9a-f]{16}$";
                };
                readonly via: {
                    readonly enum: readonly ["name", "market", "superseded", "shorthand", "punctuation", "correction", "maker"];
                };
                readonly market: {
                    readonly enum: readonly ["us", "intl", "eu", "jp"];
                };
            };
        };
        readonly redirect: {
            readonly type: "object";
            readonly required: readonly ["from_id", "from_name", "gearbook_kind", "to_id", "to_name"];
            readonly additionalProperties: false;
            readonly properties: {
                readonly from_id: {
                    readonly type: "string";
                    readonly pattern: "^[0-9a-f]{16}$";
                };
                readonly from_name: {
                    readonly type: "string";
                    readonly minLength: 1;
                };
                readonly gearbook_kind: {
                    readonly enum: readonly ["camera", "lens"];
                };
                readonly to_id: {
                    readonly type: "string";
                    readonly pattern: "^[0-9a-f]{16}$";
                };
                readonly to_name: {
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