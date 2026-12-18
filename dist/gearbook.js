// Gearbook asset access — parse the published JSONL files and build the
// reference catalog the batch matcher runs against. Runtime-agnostic: no fs,
// no fetch — callers hand in file contents as strings (or pre-parsed rows).
import { matchNormalize, matchTokens } from './match-normalize.js';
/** Parse a JSONL string, skipping blank/malformed lines. */
export function parseJsonl(text) {
    const out = [];
    for (const line of text.split('\n')) {
        if (!line.trim())
            continue;
        try {
            out.push(JSON.parse(line));
        }
        catch {
            /* skip malformed line */
        }
    }
    return out;
}
/** Build the batch-match catalog from parsed asset rows. */
export function buildMatchCatalog(cameras, lenses, aliases = []) {
    const aliasesBySlug = new Map();
    for (const a of aliases) {
        if (!a.gearbook_id || !a.alias)
            continue;
        let list = aliasesBySlug.get(a.gearbook_id);
        if (!list) {
            list = [];
            aliasesBySlug.set(a.gearbook_id, list);
        }
        list.push({ alias: a.alias, meta: a.via ? { via: a.via, ...(a.market ? { market: a.market } : {}) } : undefined });
    }
    const entries = [];
    for (const [rows, kind] of [
        [cameras, 'camera'],
        [lenses, 'lens'],
    ]) {
        for (const r of rows) {
            if (!r.name || !r.id)
                continue;
            // the record's own name doubles as an alias row in the asset — drop it
            const aliasList = (aliasesBySlug.get(r.id) ?? []).filter((a) => a.alias !== r.name);
            entries.push({
                id: r.id,
                kind,
                title: r.name,
                norm: matchNormalize(r.name),
                ...(typeof r.data?.manufacturer === 'string' && r.data.manufacturer.trim()
                    ? { manufacturer: r.data.manufacturer.trim() }
                    : {}),
                ...(kind === 'lens' && Array.isArray(r.data?.mounts) && r.data.mounts.length
                    ? { mounts: r.data.mounts.filter((m) => typeof m === 'string' && m.trim().length > 0) }
                    : {}),
                ...(kind === 'lens' && typeof r.data?.focal_min_mm === 'number'
                    ? { focalMinMm: r.data.focal_min_mm }
                    : {}),
                ...(kind === 'lens' && typeof r.data?.focal_max_mm === 'number'
                    ? { focalMaxMm: r.data.focal_max_mm }
                    : {}),
                ...(kind === 'lens' && typeof r.data?.max_aperture === 'string' && r.data.max_aperture.trim()
                    ? { maxAperture: r.data.max_aperture.trim() }
                    : {}),
                aliases: aliasList.map((a) => a.alias),
                aliasNorms: aliasList.map((a) => matchNormalize(a.alias)),
                aliasMeta: aliasList.map((a) => a.meta),
            });
        }
    }
    const byNorm = new Map();
    for (const e of entries) {
        if (!byNorm.has(e.norm))
            byNorm.set(e.norm, e);
        for (const n of e.aliasNorms)
            if (!byNorm.has(n))
                byNorm.set(n, e);
    }
    // Token index over titles AND aliases — the published name may differ from
    // what a seller writes, but an alias usually bridges it.
    const tokenIndex = new Map();
    entries.forEach((e, i) => {
        const toks = new Set(matchTokens(e.title));
        for (const a of e.aliasNorms)
            for (const t of a.split(' '))
                if (t)
                    toks.add(t);
        for (const tok of toks) {
            let list = tokenIndex.get(tok);
            if (!list) {
                list = [];
                tokenIndex.set(tok, list);
            }
            list.push(i);
        }
    });
    // Typo-correction vocabulary: title tokens only (alias rows include
    // generated variants that would skew frequencies).
    const vocab = new Map();
    for (const e of entries) {
        for (const t of matchTokens(e.title)) {
            if (!/\d/.test(t) && t.length >= 3)
                vocab.set(t, (vocab.get(t) ?? 0) + 1);
        }
    }
    // Canonicalize lens spec keys so "f/2.0" === "f/2", "18mm - 55mm" ===
    // "18-55mm", and numeric focal_min_mm/focal_max_mm join cleanly.
    const normAp = (ap) => ap.toLowerCase().replace(/^f\/?\s*/, '').replace(/(\d)\.0\b/g, '$1').replace(/\s+/g, '');
    const lensBySpec = new Map();
    for (const e of entries) {
        if (e.kind !== 'lens' || e.focalMinMm == null || e.focalMaxMm == null || !e.maxAperture)
            continue;
        const k = `${e.focalMinMm}-${e.focalMaxMm}|${normAp(e.maxAperture)}`;
        let list = lensBySpec.get(k);
        if (!list) {
            list = [];
            lensBySpec.set(k, list);
        }
        list.push(e);
    }
    return { entries, byNorm, tokenIndex, vocab, lensBySpec };
}
/** Convenience: build the catalog straight from the three JSONL file contents. */
export function catalogFromJsonl(input) {
    return buildMatchCatalog(parseJsonl(input.camerasJsonl), parseJsonl(input.lensesJsonl), input.aliasesJsonl ? parseJsonl(input.aliasesJsonl) : []);
}
//# sourceMappingURL=gearbook.js.map