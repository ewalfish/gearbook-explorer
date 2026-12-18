export type Kind = 'camera' | 'lens';
/** One published gearbook record (cameras.jsonl / lenses.jsonl row). */
export interface GearbookRow {
    id: string;
    name: string;
    /**
     * What to SHOW a person. Contract v1 guarantees it on every record — equal to
     * `name` unless the markets disagreed — so consumers never write a fallback.
     * Optional here only so a caller can hand in rows from an older asset.
     */
    recommended_name?: string;
    gearbook_version?: string;
    confidence?: string;
    data?: Record<string, unknown>;
}
/** One alias row (aliases.jsonl). */
export interface AliasRow {
    alias: string;
    gearbook_kind: Kind;
    gearbook_id: string;
    /**
     * How this alias came to exist — see ALIAS_VIA in schema.ts. An anonymous
     * alias forces every consumer to guess whether a hit was another market's
     * name, a spelling difference, or an abbreviation; those are three different
     * questions to put to a reviewer.
     */
    via?: 'name' | 'market' | 'superseded' | 'shorthand' | 'punctuation' | 'correction' | 'maker' | 'ring';
    /**
     * Which market this spelling belongs to, where known — lets a result explain
     * itself ("matched Freedom Zoom 105i, the US name") rather than silently
     * resolving to a name the searcher never typed. Only set when `via` is
     * 'market', and not always even then (a slash label names two markets without
     * saying which side is which).
     */
    market?: 'us' | 'intl' | 'eu' | 'jp';
}
/**
 * One redirect row (redirects.jsonl) — a record that was merged away, and the
 * record that absorbed it. Keeps an already-stored `gearbook_id` resolvable
 * after a twin merge instead of orphaning whatever pointed at it.
 */
export interface RedirectRow {
    from_id: string;
    from_name: string;
    gearbook_kind: Kind;
    to_id: string;
    to_name: string;
}
/** A catalog entry as the batch matcher sees it. */
export interface MatchEntry {
    id: string;
    kind: Kind;
    title: string;
    /** normalized title (matcher normalization — see match.ts) */
    norm: string;
    /** manufacturer from row.data.manufacturer (if present) */
    manufacturer?: string;
    /** lens optical/mount identity for under-specification ambiguity checks */
    mounts?: string[];
    /** normalized focal/aperture key for lensBySpec lookup */
    focalMinMm?: number;
    focalMaxMm?: number;
    maxAperture?: string;
    aliases: string[];
    /** normalized aliases, precomputed at build time */
    aliasNorms: string[];
    /**
     * Provenance for each alias, index-aligned with `aliases`.
     *
     * Carried on the entry rather than looked up from a module-level map so that
     * "which KIND of alias matched" stays a pure question about the catalog you
     * were handed — testable with a fixture, and impossible to answer against the
     * wrong asset. Entries are `undefined` for an asset older than contract v1.
     */
    aliasMeta: (AliasMeta | undefined)[];
}
/** How one alias came to exist. Mirrors the alias row's own fields. */
export interface AliasMeta {
    via: NonNullable<AliasRow['via']>;
    market?: AliasRow['market'];
}
export interface MatchCatalog {
    entries: MatchEntry[];
    /** normalized title/alias → entry (first writer wins) */
    byNorm: Map<string, MatchEntry>;
    /** token → entry indices, for candidate generation */
    tokenIndex: Map<string, number[]>;
    /** title-token vocabulary with frequencies, for typo correction */
    vocab: Map<string, number>;
    /**
     * Lens spec index: normalized `(manufacturer|focalLength|maxAperture)` →
     * entries sharing those exact optics from the same maker. Used by `matchOne`
     * to detect when an under-specified lens query ("Minolta 50mm 1:1.7",
     * "Canon 100mm f/4 Macro", "Nikon 28mm f/2.8") matches a multi-record family
     * without naming the mount, series, or version that tells them apart.
     */
    lensBySpec?: Map<string, MatchEntry[]>;
}
/** Parse a JSONL string, skipping blank/malformed lines. */
export declare function parseJsonl<T>(text: string): T[];
/** Build the batch-match catalog from parsed asset rows. */
export declare function buildMatchCatalog(cameras: GearbookRow[], lenses: GearbookRow[], aliases?: AliasRow[]): MatchCatalog;
/** Convenience: build the catalog straight from the three JSONL file contents. */
export declare function catalogFromJsonl(input: {
    camerasJsonl: string;
    lensesJsonl: string;
    aliasesJsonl?: string;
}): MatchCatalog;
//# sourceMappingURL=gearbook.d.ts.map