# The Gearbook schema

`gearbook-asset.schema.json` describes the published Gearbook asset — a
fact-only spec index of vintage cameras and lenses — as standard
[JSON Schema 2020-12](https://json-schema.org/draft/2020-12/schema), so a system
that is not JavaScript can read, validate and map it.

- **Current version:** 1.0.0, released 2026-08-14 ([changelog](CHANGELOG.md))
- **Canonical URL:** <https://ewalfish.github.io/gearbook-explorer/schema/1.0.0/gearbook-asset.schema.json>
- **In the package:** `gearbook/schema.json`

```js
import schema from 'gearbook/schema.json' with { type: 'json' }
```

```bash
curl -O https://ewalfish.github.io/gearbook-explorer/schema/1.0.0/gearbook-asset.schema.json
```

Pin the version you validate against. `/schema/latest/` exists for browsing and
changes without warning, which is the one thing a pinned integration cannot
tolerate.

## Validate a line, not a file

The asset is four **JSONL** files — one JSON object per line, no wrapping array.
There is therefore no root schema. Parse a line, then validate it against the
`$def` named for its file:

| File | `$ref` | One line is |
|---|---|---|
| `cameras.jsonl` | `#/$defs/camera` | a camera model |
| `lenses.jsonl` | `#/$defs/lens` | a lens model |
| `aliases.jsonl` | `#/$defs/alias` | a string that should resolve to a record |
| `redirects.jsonl` | `#/$defs/redirect` | a merged-away id → the surviving record |

The same map is in the document itself, under `x-gearbook.files`.

```python
import json, jsonschema

schema = json.load(open("gearbook-asset.schema.json"))
validator = jsonschema.Draft202012Validator({"$ref": "#/$defs/camera", "$defs": schema["$defs"]})

with open("cameras.jsonl") as f:
    for n, line in enumerate(f, 1):
        for e in validator.iter_errors(json.loads(line)):
            print(f"cameras.jsonl:{n} {e.json_path} {e.message}")
```

## The seven things that surprise people

**1. Absent means unknown — never `false`, `none` or `zero`.**
A record without `metered` is one no source described, not an unmetered camera.
The sharp case is `batteries: []`, which means *fully mechanical **or** unknown*
and must never render as "no battery required."

**2. `folding`, `metered` and `dx_coding` are `0`/`1` integers, not booleans.**
They have always shipped this way. Retyping the wire format would be a major
version, and the values are unambiguous, so the schema documents reality.

**3. The carrier is not the image.** `format` is what the camera *loads*;
`frame_size` is what it *exposes*. Neither is derivable from the other, which is
why both exist. A Hasselblad 500 and a Fuji GX617 are both `format: "120"` and
differ only in `frame_size` (`6×6 cm` vs `6×17 cm`). Digital splits the same way
into `sensor_format` (the size class), `sensor_size` (the dimensions) and
`sensor_tech` (the construction) — three independent facts, never copies of each
other.

**4. Query `mounts`, not `mount`.** A lens is sold in a *set* of mounts; 1,292
of them carry more than one. `mount` is that array joined with `", "` and is
deprecated. Membership on `mounts` finds 1,320 lenses that fit a Nikon F; string
equality on `mount` finds 412.

**5. `name` is the key; `recommended_name` is what you show.** `name` is unique
within its file and safe to import on. `recommended_name` is present on every
record — you never need `recommended_name ?? name` — and carries the merged form
(`Minolta Freedom/Riva Zoom 105i`) where two markets named one camera
differently.

**6. `confidence` measures completeness, not trust.** It says how explicitly a
source stated the specs. It must never reach a buyer as a quality badge.

**7. Records and `data` are open; the side tables are closed.** A new field can
appear in `data` in a *minor* release — ignore keys you do not know rather than
rejecting the row. `alias`, `redirect`, `also_takes`, `market_names` and
`variants` set `additionalProperties: false`, because there an unexpected key is
far likelier to be a producer bug than a feature.

## What a per-line schema cannot say

Six rules hold across records. They are listed in `x-gearbook.invariants` and
enforced by `validateAsset` in this package, not by the JSON Schema:

1. `id` and `name` are each unique within a file.
2. Every `alias.gearbook_id` resolves to a record of that `gearbook_kind`.
3. Every `market_names` entry has an alias row — every name it claims is findable.
4. `redirects` is a **function**: one `from_id` has exactly one `to_id`.
5. Every redirect target is live, and no redirect source is.
6. A camera sets `lens_mount` **XOR** `fixed_lens`.

For the executable version, in JavaScript:

```js
import { validateAsset, formatValidation } from 'gearbook'
console.log(formatValidation(validateAsset({ cameras, lenses, aliases, redirects })))
```

## Deprecated, removed in 2.0.0

| Field | Read instead |
|---|---|
| `camera_type` | `body_type` + `traits` + `medium` |
| `folding` | `traits` contains `"folding"` |
| `mount` (lens) | `mounts` |

All three are *derived* from their replacements, so they cannot disagree with
them. They still ship so that the decomposition was an additive minor release
rather than a coordinated one.

## How this file is maintained

The document is **generated** from `src/engine/schema.ts` by
`npm run build:schema` — the same constants `validateAsset` uses. It is not
hand-written, and the difference matters: the generation pipeline already keeps
a second copy of these rules, and the two have drifted twice (once letting the
upstream gate pass an asset this contract rejected, once failing a correct asset
4,086 times). A third hand-maintained copy facing the public would drift the same
way and be the most expensive one to be wrong.

`npm test` fails if the committed document is not what the generator produces
today, if the shipped asset violates anything the document promises, or if the
current version has no dated changelog entry.
