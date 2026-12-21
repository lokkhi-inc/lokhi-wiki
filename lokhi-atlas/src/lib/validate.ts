// Whole-repo validation: per-card schema and rules, plus rules across cards.
import { categorySchema, problemSchema, problemRules, type Problem } from './schema.ts';

export interface RawProblem {
  file: string;
  data: unknown;
}

export interface Report {
  errors: string[];
  warnings: string[];
  problems: Problem[];
}

function fmtPath(path: PropertyKey[]): string {
  return path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${String(p)}`)).join('').replace(/^\./, '');
}

// Global id index. Journeys will reference argument and feature ids through this.
export function buildIndex(problems: Problem[]) {
  const problemIds = new Map<string, string>();
  const argumentIds = new Map<string, string>();
  const featureIds = new Map<string, string>();
  for (const problem of problems) {
    problemIds.set(problem.id, problem.id);
    for (const a of problem.arguments) argumentIds.set(a.id, problem.id);
    for (const f of problem.features) featureIds.set(f.id, problem.id);
  }
  return { problemIds, argumentIds, featureIds };
}

export function validateContent(input: { categories: unknown; problems: RawProblem[] }): Report {
  const errors: string[] = [];
  const warnings: string[] = [];

  const cats = categorySchema.array().safeParse(input.categories);
  const categoryIds = new Set<string>();
  if (!cats.success) {
    for (const e of cats.error.issues) errors.push(`categories.yaml ${fmtPath(e.path)}: ${e.message}`);
  } else {
    for (const c of cats.data) categoryIds.add(c.id);
  }

  const problems: Problem[] = [];
  for (const raw of input.problems) {
    const parsed = problemSchema.safeParse(raw.data);
    if (!parsed.success) {
      for (const e of parsed.error.issues) errors.push(`${raw.file} ${fmtPath(e.path)}: ${e.message}`);
      continue;
    }
    const problem = parsed.data;
    for (const p of problemRules(problem)) errors.push(`${raw.file} ${fmtPath(p.path)}: ${p.message}`);

    const stem = raw.file.split('/').pop()!.replace(/\.md$/, '');
    if (stem !== problem.id) errors.push(`${raw.file} id: "${problem.id}" does not match file name "${stem}.md"`);
    if (cats.success && !categoryIds.has(problem.category)) {
      errors.push(`${raw.file} category: unknown category "${problem.category}" (add it to categories.yaml)`);
    }

    const last = problem.lokhi.history.at(-1);
    const now = problem.lokhi.stands_at;
    if (last && now && (last.stands_at.from !== now.from || last.stands_at.to !== now.to)) {
      warnings.push(`${raw.file} lokhi.history: latest entry does not match lokhi.stands_at`);
    }
    if (problem.status !== 'draft' && JSON.stringify(problem).includes('TODO')) {
      warnings.push(`${raw.file}: status is "${problem.status}" but the card still contains TODO`);
    }
    problems.push(problem);
  }

  // Argument and feature ids must be unique across all cards so that journeys
  // and the /mvp page can reference them without naming the problem.
  for (const kind of ['problem', 'argument', 'feature'] as const) {
    const owner = new Map<string, string>();
    for (const problem of problems) {
      const ids = kind === 'problem' ? [problem.id] : (kind === 'argument' ? problem.arguments : problem.features).map((x) => x.id);
      for (const x of ids) {
        const prev = owner.get(x);
        if (prev && prev !== problem.id) errors.push(`${kind} id "${x}" is used in both "${prev}" and "${problem.id}"`);
        else if (prev && kind === 'problem') errors.push(`problem id "${x}" is used by more than one file`);
        owner.set(x, problem.id);
      }
    }
  }

  return { errors, warnings, problems };
}

// ---- User problem statements ----
import { statementCategorySchema, statementSchema, type Statement, type StatementCategory } from './schema.ts';

export function validateStatements(input: { categories: unknown; statements: unknown }) {
  const errors: string[] = [];
  const warnings: string[] = [];
  let categories: StatementCategory[] = [];
  let statements: Statement[] = [];

  const cats = statementCategorySchema.array().safeParse(input.categories);
  if (cats.success) categories = cats.data;
  else for (const e of cats.error.issues) errors.push(`statement-categories.yaml ${fmtPath(e.path)}: ${e.message}`);

  const sts = statementSchema.array().safeParse(input.statements);
  if (sts.success) statements = sts.data;
  else for (const e of sts.error.issues) errors.push(`statements.yaml ${fmtPath(e.path)}: ${e.message}`);

  const catIds = new Set<string>();
  const orders = new Set<number>();
  for (const c of categories) {
    if (catIds.has(c.id)) errors.push(`statement-categories.yaml: duplicate id "${c.id}"`);
    if (orders.has(c.order)) errors.push(`statement-categories.yaml: duplicate order ${c.order} ("${c.id}")`);
    catIds.add(c.id);
    orders.add(c.order);
  }
  const seen = new Set<string>();
  for (const s of statements) {
    if (seen.has(s.id)) errors.push(`statements.yaml: duplicate id "${s.id}"`);
    seen.add(s.id);
    for (const c of s.categories) {
      if (!catIds.has(c)) errors.push(`statements.yaml ${s.id}: unknown category "${c}"`);
    }
    // Statements are written in the user's voice, starting with "I".
    if (!/^I[ '’]/.test(s.text)) warnings.push(`statements.yaml ${s.id}: does not start with "I" ("${s.text.slice(0, 40)}")`);
  }
  for (const c of categories) {
    if (!statements.some((s) => s.categories[0] === c.id)) warnings.push(`statement-categories.yaml: "${c.id}" has no statements`);
  }
  return { errors, warnings, categories, statements };
}
