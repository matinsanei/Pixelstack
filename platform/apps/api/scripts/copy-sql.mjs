// scripts/copy-sql.mjs
// Copies the reference SQL dumps into dist so that dist/db/init.js and the
// self-heal service can find them at runtime (tsc does not copy .sql files).
import { cpSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(__dirname, '../src/db/init-scripts');
const distDir = resolve(__dirname, '../dist/db/init-scripts');

if (existsSync(srcDir)) {
  cpSync(srcDir, distDir, { recursive: true });
}
