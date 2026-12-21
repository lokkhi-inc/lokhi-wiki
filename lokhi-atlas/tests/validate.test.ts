// Each required failure of `npm run check`, exercised against a mutated copy of the seed card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { validateContent } from '../src/lib/validate.ts';

const SEED = 'src/content/problems/setting-aside-money.md';
const seed = parse(readFileSync(SEED, 'utf8').split(/^---$/m)[1]);
const categories = parse(readFileSync('src/content/categories.yaml', 'utf8'));

function run(mutate: (card: any) => void, extra: any[] = []) {
  const card = structuredClone(seed);
  mutate(card);
  const problems = [{ file: SEED, data: card }, ...extra.map((data) => ({ file: `src/content/problems/${data.id}.md`, data }))];
  return validateContent({ categories, problems }).errors;
}

function fails(errors: string[], pattern: RegExp) {
  assert.ok(errors.some((e) => pattern.test(e)), `expected an error matching ${pattern}, got:\n${errors.join('\n')}`);
}

test('seed card passes', () => assert.deepEqual(run(() => {}), []));

test('unknown argument id in feature supports', () =>
  fails(run((c) => c.features[0].supports.push('arg-nope')), /unknown argument id "arg-nope"/));

test('feature with no supports', () => fails(run((c) => (c.features[0].supports = [])), /supports no argument/));

test('unknown source id on a solution', () =>
  fails(run((c) => (c.spectrum.solutions[0].source = 'src-nope')), /unknown source id "src-nope"/));

test('solution with no source', () => fails(run((c) => delete c.spectrum.solutions[0].source), /solutions\[0\]\.source/));

test('solution with no verification', () =>
  fails(run((c) => delete c.spectrum.solutions[0].verification), /solutions\[0\]\.verification/));

test('solution claiming more verification than its source', () =>
  fails(run((c) => (c.spectrum.solutions[1].verification = 'verified')), /only secondary/));

test('stance with no rationale', () => fails(run((c) => (c.lokhi.rationale = '  ')), /has no rationale/));

test('mvp "in" while lokhi.decided is false', () =>
  fails(run((c) => (c.features[0].mvp = 'in')), /mvp "in" but lokhi.decided is false/));

test('unknown category', () => fails(run((c) => (c.category = 'housing')), /unknown category "housing"/));

test('solution level outside the spectrum', () =>
  fails(run((c) => (c.spectrum.solutions[0].level = 9)), /outside spectrum.levels/));

test('argument id reused across cards', () => {
  const other = structuredClone(seed);
  other.id = 'other-card';
  other.features = [];
  fails(run(() => {}, [other]), /argument id "arg-physical-boundary" is used in both/);
});

test('answers: problem longer than 140 characters', () =>
  fails(run((c) => (c.answers.problem = 'x'.repeat(141))), /answers\.problem: must be 140 characters or fewer/));

test('answers: missing answers block', () => fails(run((c) => delete c.answers), /answers/));

test('answers: unresolved lead ids', () => {
  fails(run((c) => (c.answers.claims_lead = 'arg-nope')), /unknown argument id "arg-nope"/);
  fails(run((c) => (c.answers.gap_lead = 'gap-nope')), /unknown gap id "gap-nope"/);
  fails(run((c) => (c.answers.unknown_lead = 'q-nope')), /unknown question id "q-nope"/);
  fails(run((c) => c.answers.build_lead.push('feat-nope')), /unknown feature id "feat-nope"/);
});

test('answers: build_lead takes only in or candidate features', () =>
  fails(run((c) => c.answers.build_lead.push('feat-horizon-fit')), /has mvp "later"; build_lead takes only in or candidate/));

test('answers: empty build_lead is allowed', () => assert.deepEqual(run((c) => (c.answers.build_lead = [])), []));

test('decision_needed required while position is not agreed', () =>
  fails(run((c) => delete c.answers.decision_needed), /decision_needed is required while the position is not agreed/));

test('decision_needed optional once agreed with nothing blocking', () =>
  assert.deepEqual(
    run((c) => {
      c.lokhi.decided = true;
      delete c.answers.decision_needed;
    }),
    [],
  ));

test('decision_needed required when an open question blocks an mvp in feature', () =>
  fails(
    run((c) => {
      c.lokhi.decided = true;
      c.features[0].mvp = 'in';
      c.open_questions[0].blocks = ['feat-virtual-pockets'];
      delete c.answers.decision_needed;
    }),
    /open question "q-aggregation-access" blocks an mvp "in" feature/,
  ));
