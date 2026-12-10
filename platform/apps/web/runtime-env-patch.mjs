import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/standalone';
const domain = (process.env.NEXT_PUBLIC_DOMAIN_NAME || process.env.DOMAIN_NAME || '').trim();

const replacements = [
  [
    'https://__pixelstack_api_host__',
    (process.env.NEXT_PUBLIC_API_URL || (domain ? `https://api.${domain}` : '')).replace(/\/+$/, ''),
  ],
  [
    'https://__pixelstack_media_host__',
    (process.env.NEXT_PUBLIC_MEDIA_URL || (domain ? `https://media.${domain}` : '')).replace(/\/+$/, ''),
  ],
  [
    'https://__pixelstack_cms_host__',
    (
      process.env.NEXT_PUBLIC_CMS_API_URL ||
      process.env.NEXT_PUBLIC_STRAPI_API_URL ||
      (domain ? `https://cms.${domain}` : '')
    ).replace(/\/+$/, ''),
  ],
  ['__pixelstack_domain__', domain],
];

const TARGET_EXTS = new Set(['.js', '.mjs', '.cjs', '.html', '.json', '.rsc']);
const SKIP_DIRS = new Set(['node_modules', 'public']);

let patchedFiles = 0;

function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        walk(path.join(dir, entry.name));
      }
      continue;
    }
    if (!entry.isFile() || !TARGET_EXTS.has(path.extname(entry.name))) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    const content = fs.readFileSync(fullPath, 'utf8');
    if (!content.includes('__pixelstack_')) {
      continue;
    }
    let updated = content;
    for (const [token, value] of replacements) {
      if (updated.includes(token)) {
        updated = updated.split(token).join(value);
      }
    }
    if (updated !== content) {
      fs.writeFileSync(fullPath, updated, 'utf8');
      patchedFiles += 1;
    }
  }
}

walk(ROOT);
console.log(`[runtime-env-patch] domain="${domain || '(empty)'}" patched=${patchedFiles} file(s)`);
