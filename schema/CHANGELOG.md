# Gearbook schema changelog

Every version of `gearbook-asset.schema.json` that has ever been published,
newest first. Each heading is `## MAJOR.MINOR.PATCH — YYYY-MM-DD` and a test
fails if the current `SCHEMA_VERSION` has no entry here, if the dates run
backwards, or if a version appears twice.

**What the numbers mean**

| | Changes when | Your code |
|---|---|---|
| **MAJOR** | A field or vocabulary value is **removed** or retyped, or a constraint tightens | May break — read the migration note |
| **MINOR** | A field or vocabulary value is **added**, or a constraint relaxes | Keeps working; new data is ignorable |
| **PATCH** | Descriptions, titles, examples | Nothing to do |

MAJOR equals the asset contract (`ASSET_CONTRACT`), *not* the npm package
version. The package version moves on every data refresh; the schema version
moves only when the shape does. Pin the schema version you validate against —
never `latest`, which changes under you by definition.

This file describes the **schema**. For changes to the *data* — new records,
corrected facts — see the release tags and `gearbook_version`, the build date
stamped on every row.

---

## 1.1.0 — 2026-12-17

**Added**

- `via: "ring"` in the alias vocabulary — the wording engraved on a lens front
  ring, where it differs from the catalogue name by more than the numbers: the
  maker in front (`Asahi`, `Asahi Pentax`), `Auto`, `Lens` / `Zoom Lens`, a
  coating word placed first (`RMC`), a series word (`Zoom+Macro`, `AR`), and
  the ring's own numeral habit (`1:2.8`, `f=105mm`, `1:1.8/55`). A lens is
  named in the catalogue by its optical facts (`Rikenon P 50mm f/1.7`); a ring
  is read as `1:1.7 50mm`. It is a SEARCH key — not a name to show in an
  "also known as" list (`names()` excludes it from `spoken`).
- Issued as minor: an added vocabulary value. Every 1.0.0 document stays valid.

**Notes for integrators**

- Treat `via: "ring"` aliases as search keys. If you build a "names" display
  from `ALIAS_VIA`, filter to the spoken kinds (`name`, `market`, `superseded`,
  `correction`, `maker`) or call `names(record, aliases)`.

---

## 1.0.0 — 2026-08-14

First published schema. The asset has shipped since contract v1; what is new is
that its shape is now readable by something that is not JavaScript.

**Added**

- `gearbook-asset.schema.json` — JSON Schema 2020-12 covering all four files:
  `cameras.jsonl`, `lenses.jsonl`, `aliases.jsonl`, `redirects.jsonl`. Each
  `$def` describes **one line**; there is no root object.
- The **spec vocabularies**, published for the first time. `medium`, `format`
  (53 values), `shutter_type`, `meter_type`, `sensor_tech`, `sensor_format`,
  `exposure_modes`, `lens_type` and the deprecated `camera_type` previously
  existed only in the private generation repo, so an integrator could see
  `format: "620"` with no way to learn what the other values were or whether
  the list was closed.
- `x-gearbook` — the version, release date, asset contract, a filename → `$def`
  map, and the six cross-record **invariants** a per-line schema cannot state
  (id/name uniqueness, alias resolution, market-name reachability, redirects
  being a function, redirect liveness, and `lens_mount` XOR `fixed_lens`).
- Package export `gearbook/schema.json`, so an installed dependency carries its
  own schema, and a Pages copy at the document's own `$id` so it dereferences.

**Notes for integrators**

- `folding`, `metered` and `dx_coding` are **`0`/`1` integers, not booleans**.
  They have always shipped this way. Documented rather than changed: retyping
  the wire format would be a major, and the values are unambiguous.
- `data` and the record envelope are **open objects**. Unknown keys may appear
  in a minor release — ignore them rather than rejecting the row. The four side
  tables (`alias`, `redirect`, `also_takes`, `market_names`, `variants`) are
  closed, where an unexpected key is far likelier to be a producer bug.
- An **absent** field means no source stated the fact. It never means `false`,
  `none` or `zero`. `batteries: []` is the sharp case: it means *mechanical or
  unknown*, so it must never render as "no battery required".
- `fixed_lens` is the one object that writes its unknowns as explicit `null`
  instead of omitting the key.
- `mounts` (array) is the field to query on a lens; `mount` is that array joined
  and is deprecated. Membership finds 1,320 lenses for a Nikon F where string
  equality finds 412.
- `camera_type` and `folding` are deprecated, derived from `body_type` +
  `traits` + `medium`, and will be **removed in 2.0.0**. Read the axes.
