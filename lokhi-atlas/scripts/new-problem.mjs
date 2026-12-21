// npm run new:problem -- <slug> [--category <id>]
// Scaffolds src/content/problems/<slug>.md from templates/problem.md.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const catFlag = args.indexOf('--category');
const categories = parse(readFileSync('src/content/categories.yaml', 'utf8')).map((c) => c.id);
const category = catFlag >= 0 ? args[catFlag + 1] : categories[0];

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

if (!slug) fail('usage: npm run new:problem -- <slug> [--category <id>]');
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(`slug must be lowercase kebab-case, got "${slug}"`);
if (!categories.includes(category)) fail(`unknown category "${category}"; known: ${categories.join(', ')}`);

const path = `src/content/problems/${slug}.md`;
if (existsSync(path)) fail(`${path} already exists`);

const today = new Date().toISOString().slice(0, 10);
const body = readFileSync('templates/problem.md', 'utf8')
  .replaceAll('{{id}}', slug)
  .replaceAll('{{category}}', category)
  .replaceAll('{{date}}', today);
writeFileSync(path, body);
console.log(`created ${path} (category: ${category}). Fill it in, then run npm run check.`);
