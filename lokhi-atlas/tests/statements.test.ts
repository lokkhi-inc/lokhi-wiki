// The founders' statement list and the rules that keep it clean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { validateStatements } from '../src/lib/validate.ts';

const categories = parse(readFileSync('src/content/statement-categories.yaml', 'utf8'));
const statements = parse(readFileSync('src/content/statements.yaml', 'utf8'));
const run = (mutate: (c: any[], s: any[]) => void = () => {}) => {
  const c = structuredClone(categories), s = structuredClone(statements);
  mutate(c, s);
  return validateStatements({ categories: c, statements: s });
};
const fails = (errors: string[], re: RegExp) => assert.ok(errors.some((e) => re.test(e)), `expected ${re}, got:\n${errors.join('\n')}`);

test('seed list: 10 categories, 40 statements, 4 each, no errors', () => {
  const r = run();
  assert.deepEqual(r.errors, []);
  assert.equal(r.categories.length, 10);
  assert.equal(r.statements.length, 40);
  for (const c of r.categories) assert.equal(r.statements.filter((s) => s.categories[0] === c.id).length, 4, c.id);
});

test('statements that do not start with "I" are flagged, not rewritten', () => {
  const w = run().warnings.join('\n');
  assert.match(w, /managing-cash-flow-3/);
  assert.match(w, /staying-on-top-1/);
  assert.equal(statements.find((s: any) => s.id === 'managing-cash-flow-3').text, "My income and expenses don't always line up.");
});

test('labels start empty: nothing is marked analyzed without a basis', () => {
  for (const s of run().statements) {
    assert.deepEqual([s.comb, s.avoidance, s.nudges, s.models, s.paths_out, s.behavior_change], [[], [], [], [], [], []], s.id);
  }
});

test('unknown category, duplicate id and duplicate order are errors', () => {
  fails(run((_, s) => (s[0].categories = ['nope'])).errors, /unknown category "nope"/);
  fails(run((_, s) => (s[1].id = s[0].id)).errors, /duplicate id/);
  fails(run((c) => (c[1].order = 1)).errors, /duplicate order 1/);
});

test('statement needs text and at least one category', () => {
  fails(run((_, s) => (s[0].text = '  ')).errors, /must not be empty/);
  fails(run((_, s) => (s[0].categories = [])).errors, /categories/);
});

test('COM-B labels only accept the six components', () => {
  assert.deepEqual(run((_, s) => (s[0].comb = ['social-opportunity', 'automatic-motivation'])).errors, []);
  fails(run((_, s) => (s[0].comb = ['willpower'])).errors, /comb/);
});
