// Fails if any internal href/src in the built site points at a file that does not exist.
// Usage: node scripts/check-links.mjs <site-dir> [base-prefix]
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, posix } from 'node:path';

const [root = '_site', prefix = ''] = process.argv.slice(2);
const rootAbs = resolve(root);
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})(rootAbs);

const broken = [];
let checked = 0;
for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  const pageUrl = posix.join(prefix || '', '/', file.slice(rootAbs.length).split(/[\\/]/).join('/'));
  for (const [, attr, raw] of html.matchAll(/\b(href|src)="([^"]*)"/g)) {
    if (!raw || /^(https?:|mailto:|tel:|data:|javascript:|#)/.test(raw) || raw.startsWith('//')) continue;
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;
    let target;
    if (clean.startsWith('/')) {
      // Root-relative links must carry the base prefix, or they break on project pages.
      if (prefix && !(clean === prefix || clean.startsWith(prefix + '/'))) {
        broken.push(`${file.slice(rootAbs.length)}: ${attr}="${raw}" ignores base ${prefix}`);
        continue;
      }
      target = join(rootAbs, clean.slice(prefix.length));
    } else {
      target = resolve(dirname(file), clean);
    }
    checked++;
    const ok = existsSync(target) && (statSync(target).isFile() || existsSync(join(target, 'index.html')));
    if (!ok) broken.push(`${file.slice(rootAbs.length)}: ${attr}="${raw}" -> missing`);
  }
}
if (broken.length) {
  console.error(`Broken links (${broken.length}):\n  ` + broken.join('\n  '));
  process.exit(1);
}
console.log(`Link check ok: ${checked} internal references across ${files.filter((f) => f.endsWith('.html')).length} pages.`);
