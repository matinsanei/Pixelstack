// scripts/gen-view-sql.ts
// Regenerates the reference SQL dumps from the single source of truth
// (src/db/view-ddl.ts). Run with: pnpm gen:views
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CREATE_VIEWS_SQL } from '../src/db/view-ddl.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../src/db/init-scripts');

const header = `--
-- GENERATED FILE — DO NOT EDIT BY HAND.
-- Live source of truth: src/db/view-ddl.ts (regenerate with: pnpm gen:views)
--
-- Run inside the saleor-db container: psql -U saleor -d saleor -f <this file>
--

`;

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'create-views.sql'), header + CREATE_VIEWS_SQL + '\n');
writeFileSync(resolve(outDir, 'saleor-views.sql'), header + CREATE_VIEWS_SQL + '\n');
