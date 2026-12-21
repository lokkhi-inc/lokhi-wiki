// npm run check: validates every card and exits non-zero on any error.
// Usage: tsx scripts/validate.ts [contentDir]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import { validateContent, validateStatements, type RawProblem } from '../src/lib/validate.ts';

const contentDir = process.argv[2] ?? 'src/content';

function frontmatter(path: string): unknown {
  const text = readFileSync(path, 'utf8');
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) throw new Error(`${path}: missing YAML frontmatter`);
  return parse(m[1]);
}

const problemDir = join(contentDir, 'problems');
const problems: RawProblem[] = existsSync(problemDir)
  ? readdirSync(problemDir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const file = relative(process.cwd(), join(problemDir, f));
        return { file, data: frontmatter(file) };
      })
  : [];

const categories = parse(readFileSync(join(contentDir, 'categories.yaml'), 'utf8'));
const report = validateContent({ categories, problems });

const stmtReport = validateStatements({
  categories: parse(readFileSync(join(contentDir, 'statement-categories.yaml'), 'utf8')),
  statements: parse(readFileSync(join(contentDir, 'statements.yaml'), 'utf8')),
});

const errors = [...report.errors, ...stmtReport.errors];
const warnings = [...report.warnings, ...stmtReport.warnings];
for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);

if (errors.length) {
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log(`ok       ${problems.length} card(s), ${stmtReport.statements.length} statement(s) in ${stmtReport.categories.length} categories, ${warnings.length} warning(s).`);
