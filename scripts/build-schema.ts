#!/usr/bin/env tsx
/**
 * `npm run build:schema` — emit the published JSON Schema.
 *
 * Source of truth is src/engine/schema.ts. This writes it to two places:
 *
 *   schema/gearbook-asset.schema.json   committed, and shipped in the npm
 *                                       package (`files`), so an installed
 *                                       dependency carries its own schema.
 *   public/schema/<version>/…           gitignored, copied into the SPA build
 *                                       and served on GitHub Pages, so the
 *                                       document's own $id dereferences.
 *
 * The `latest` copy is a convenience for browsing. Nobody should validate
 * against it: it changes under you by definition, which is the one thing a
 * pinned integration cannot tolerate.
 *
 * Writing happens only when this file is RUN, never when it is imported — the
 * staleness test imports the serializer to compare against the committed file,
 * and a module that rewrote that file on import would make the comparison
 * unfailable.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { serializeAssetSchema, SCHEMA_VERSION, SCHEMA_RELEASED } from '../src/engine/schema'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export function writeSchema(): string[] {
  const json = serializeAssetSchema()
  const targets = [
    join(root, 'schema', 'gearbook-asset.schema.json'),
    join(root, 'public', 'schema', SCHEMA_VERSION, 'gearbook-asset.schema.json'),
    join(root, 'public', 'schema', 'latest', 'gearbook-asset.schema.json'),
  ]
  for (const path of targets) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, json)
  }
  console.log(`✓ gearbook-asset.schema.json v${SCHEMA_VERSION} (${SCHEMA_RELEASED}) — ${targets.length} copies, ${json.length} bytes`)
  return targets
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeSchema()
