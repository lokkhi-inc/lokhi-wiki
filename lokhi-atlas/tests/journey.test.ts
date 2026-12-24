// The user journey: the math, the ledger, the migration, the 20 steps, and the tone of the written pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { computeGap, formatApprox, formatExact, heroSize, monthsUntil } from '../src/lib/journey/gap.ts';
import { award, balance, emptyLedger, undo } from '../src/lib/journey/ledger.ts';
import { COINS_TO_XP, migrateDreamLabState, stripNeverInLoop, toLoopPayload } from '../src/lib/journey/migrate.ts';
import { ACTIONS, FIRST_LOOP_XP, PRESETS, computeView, confirmAction, initialState, togglePlan } from '../src/lib/journey/sim.ts';
import { JOURNEY_STEPS, TOTAL_STEP_XP } from '../src/lib/journey/steps.ts';
import { COMB_GLOSSARY, STAGES } from '../src/lib/journey/stages.ts';
import { HORIZONS } from '../src/lib/journey/horizons.ts';
import { FIGURES, journeySchema } from '../src/lib/journey/schema.ts';

const T = '2026-12-24T00:00:00.000Z';

// ---- the gap -------------------------------------------------------------------------------------------------

test('gap: surplus covers it, and the sentence says so', () => {
  const g = computeGap({ target_jpy: 6_000_000, saved_jpy: 1_400_000, months: 18, monthly_surplus_jpy: 430_000 });
  assert.equal(g.monthly_gap_jpy, 255_556); // ceil(4,600,000 / 18)
  assert.equal(g.covered, true);
  assert.equal(g.short_jpy, 0);
  assert.equal(g.headroom_jpy, 430_000 - 255_556);
});

test('gap: not yet covered reports how much more room would close it, never a negative gap', () => {
  const g = computeGap({ target_jpy: 6_000_000, saved_jpy: 1_400_000, months: 36, monthly_surplus_jpy: 60_000 });
  assert.equal(g.covered, false);
  assert.equal(g.short_jpy, g.monthly_gap_jpy - 60_000);
  assert.ok(g.monthly_gap_jpy > 0 && g.available_jpy === 60_000);
  assert.equal(g.months_to_close, Math.ceil(4_600_000 / 60_000));
});

test('gap: a tighter month keeps its true value but gives the bridge zero room', () => {
  const g = computeGap({ target_jpy: 1_000_000, saved_jpy: 0, months: 10, monthly_surplus_jpy: -50_000 });
  assert.equal(g.tighter_month, true);
  assert.equal(g.available_jpy, 0);
  assert.equal(g.months_to_close, null);
  assert.equal(g.monthly_gap_jpy, 100_000);
});

test('gap: an already-funded dream needs nothing, and at least one month is always used', () => {
  const g = computeGap({ target_jpy: 500_000, saved_jpy: 800_000, months: 0, monthly_surplus_jpy: 10_000 });
  assert.equal(g.remaining_jpy, 0);
  assert.equal(g.monthly_gap_jpy, 0);
  assert.equal(g.months, 1);
  assert.equal(g.percent_funded, 100);
  assert.equal(g.months_to_close, 0);
});

test('gap: pledged extra room is counted, so one small action can close it', () => {
  const base = { target_jpy: 1_200_000, saved_jpy: 0, months: 12, monthly_surplus_jpy: 90_000 };
  assert.equal(computeGap(base).covered, false);
  assert.equal(computeGap({ ...base, extra_monthly_jpy: 10_000 }).covered, true);
});

test('months: at least one, and a bad date does not throw', () => {
  assert.equal(monthsUntil('2026-12-01', '2026-12-01'), 1);
  assert.equal(monthsUntil('2026-01-01', '2027-01-01'), 12);
  assert.equal(monthsUntil('nonsense', '2027-01-01'), 1);
});

// ---- showing numbers --------------------------------------------------------------------------------------------

test('approx: the figure from the brief becomes ~9.5L approx; exact stays exact', () => {
  assert.equal(formatApprox(959_590, 'INR'), '~9.5L approx');
  assert.equal(formatExact(959_590, 'INR'), '₹9,59,590');
});

test('approx: yen, half-unit under ten and whole units after; small numbers stay exact', () => {
  assert.equal(formatApprox(8_000_000), '~¥8M approx');
  assert.equal(formatApprox(5_180_000), '~¥5M approx');
  assert.equal(formatApprox(430_000), '~¥430k approx');
  assert.equal(formatApprox(9_500), '¥9,500');
  assert.equal(formatApprox(12_500_000, 'INR'), '~1.5Cr approx');
});

test('hero numbers step down once they pass six digits', () => {
  assert.equal(heroSize(99_999), 'numeral-xl');
  assert.equal(heroSize(959_590), 'numeral-lg');
});

// ---- the one ledger ---------------------------------------------------------------------------------------------

test('ledger: unverified work earns nothing yet; confirming earns once', () => {
  let l = emptyLedger();
  l = award(l, { id: 'a', at: T, source: 'optimize', amount: 25, verified: false });
  assert.equal(balance(l), 0);
  l = award(l, { id: 'b', at: T, source: 'optimize', amount: 25, verified: true });
  l = award(l, { id: 'b', at: T, source: 'optimize', amount: 25, verified: true });
  assert.equal(balance(l), 25);
});

test('ledger: undoing a plan removes it; undoing a confirmed action keeps the XP', () => {
  let l = award(emptyLedger(), { id: 'plan', at: T, source: 'grow', amount: 30, verified: false });
  l = award(l, { id: 'done', at: T, source: 'optimize', amount: 25, verified: true });
  l = undo(l, 'plan');
  assert.equal(l.entries.some((e) => e.id === 'plan'), false);
  const before = balance(l);
  l = undo(l, 'done');
  assert.equal(balance(l), before);
  assert.match(l.entries.find((e) => e.id === 'done')?.note ?? '', /XP stays/);
});

test('ledger: the balance never goes down, whatever is done to it', () => {
  let l = emptyLedger(), last = 0;
  for (const [i, v] of [true, false, true, true, false].entries()) {
    l = award(l, { id: `e${i}`, at: T, source: 'quest', amount: 10 * (i + 1), verified: v });
    if (i % 2) l = undo(l, `e${i - 1}`);
    assert.ok(balance(l) >= last);
    last = balance(l);
  }
});

// ---- the migration ----------------------------------------------------------------------------------------------

test('migration: coins become XP one for one, so the visible total never drops', () => {
  const r = migrateDreamLabState({ dreams: { a: { title: 'A trip', status: 'active', coins: 40 }, b: { status: 'weird' } }, coins: 10, board: { x: 1 } }, T);
  assert.equal(balance(r.state.ledger), 50 * COINS_TO_XP);
  assert.equal(r.state.dreams.a.status, 'active');
  assert.equal(r.state.dreams.b.status, 'exploring');
  assert.deepEqual(r.state.ui, { board: { x: 1 } }); // unknown keys are kept
  assert.equal(r.state.version, 2);
});

test('migration: health_score and as_of_date are removed wherever they sit', () => {
  const r = migrateDreamLabState({ health_score: 72, dreams: {}, deep: { list: [{ as_of_date: '2026-01-01', keep: 1 }] } }, T);
  const flat = JSON.stringify(r.state);
  assert.ok(!flat.includes('health_score') && !flat.includes('as_of_date'));
  assert.deepEqual(stripNeverInLoop({ a: [{ health_score: 1, b: 2 }] }), { a: [{ b: 2 }] });
});

test('migration: bad or missing input never throws and gives a fresh state', () => {
  for (const bad of [null, undefined, 42, 'x', [], { dreams: 'no' }, { dreams: { a: 5 } }]) {
    const r = migrateDreamLabState(bad, T);
    assert.equal(r.state.version, 2);
    assert.ok(Array.isArray(r.state.ledger.entries));
  }
});

test('payloads carry only the fields named for them', () => {
  const out = toLoopPayload({ monthly_surplus_jpy: 1, liquid_savings_jpy: 2, health_score: 80, as_of_date: 'x' } as Record<string, unknown>, ['monthly_surplus_jpy', 'liquid_savings_jpy']);
  assert.deepEqual(out, { monthly_surplus_jpy: 1, liquid_savings_jpy: 2 });
});

test('the contract file declares no score and no as-of date on any payload', () => {
  const src = readFileSync('src/lib/journey/types.ts', 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.includes('NEVER_IN_LOOP')).join('\n');
  assert.ok(!/\b(health_score|as_of_date)\??:/.test(src));
});

// ---- the simulator -----------------------------------------------------------------------------------------------

test('simulator: the aha line states the gap and the surplus when the surplus covers it', () => {
  const v = computeView(initialState('home-deposit'));
  assert.match(v.aha, /^Saving ¥255,556\/month closes this gap, and you already have ¥430,000 surplus\.$/);
  assert.equal(v.provenance, 'verified');
});

test('simulator: when room is short, it names how much more would close it and offers an action', () => {
  const v = computeView(initialState('tighter-month'));
  assert.match(v.aha, /more would close it\. One small action below could help\./);
  assert.equal(v.gap.covered, false);
});

test('simulator: a plan is an estimate; confirming it is the only way to earn XP, once', () => {
  let s = initialState('tighter-month');
  s = togglePlan(s, 'optimize', T);
  assert.equal(computeView(s).provenance, 'gentle_estimate');
  assert.equal(computeView(s).xp, 0);
  s = confirmAction(s, 'optimize', T);
  const xp = ACTIONS.find((a) => a.id === 'optimize')!.xp + FIRST_LOOP_XP;
  assert.equal(computeView(s).xp, xp);
  assert.equal(computeView(s).provenance, 'verified');
  assert.equal(computeView(confirmAction(s, 'optimize', T)).xp, xp); // not twice
  const s2 = confirmAction(s, 'grow', T);
  assert.equal(computeView(s2).xp, xp + ACTIONS.find((a) => a.id === 'grow')!.xp); // the badge is only once
});

test('simulator: undo then redo never double-counts, and the total only ever goes up', () => {
  let s = confirmAction(initialState('tighter-month'), 'optimize', T);
  const afterFirst = computeView(s).xp;
  s = togglePlan(s, 'optimize', T); // un-plan a confirmed action: the XP stays
  assert.equal(computeView(s).xp, afterFirst);
  s = togglePlan(s, 'optimize', T);
  s = confirmAction(s, 'optimize', T);
  assert.equal(computeView(s).xp, afterFirst); // confirmed again: same effort, same XP, and the badge is not repeated
});

test('simulator: un-planning an unconfirmed action takes its estimate out of the bridge', () => {
  let s = initialState('tighter-month');
  const base = computeView(s).gap.available_jpy;
  s = togglePlan(s, 'grow', T);
  assert.ok(computeView(s).gap.available_jpy > base);
  s = togglePlan(s, 'grow', T);
  assert.equal(computeView(s).gap.available_jpy, base);
  assert.equal(computeView(s).xp, 0);
});

test('simulator: the dream strip never goes backwards, and the route is a dream deep link', () => {
  for (const p of PRESETS) {
    const v = computeView(initialState(p.id));
    assert.ok(v.strip.delta >= 0 && v.strip.to >= v.strip.from);
    assert.match(v.route, /^\/dream-lab\/[a-z-]+$/);
  }
});

// ---- the 20 steps, the voices, the horizons -------------------------------------------------------------------------

test('guided plan: 20 steps, numbered 1 to 20, with the app\'s XP', () => {
  assert.equal(JOURNEY_STEPS.length, 20);
  assert.deepEqual(JOURNEY_STEPS.map((s) => s.id), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.equal(TOTAL_STEP_XP, 600);
  assert.equal(JOURNEY_STEPS[19].xp, 200);
});

test('guided plan: every step has a deep link, a COM-B lever, a pattern and a copy hook', () => {
  for (const s of JOURNEY_STEPS) {
    assert.match(s.route, /^\/(home|dream-lab|grow|optimize)(\/|#|$)/, `step ${s.id}`);
    assert.ok(s.comb.length > 0 && s.weakness && s.hook, `step ${s.id}`);
    assert.ok(STAGES.some((g) => g.id === s.stage), `step ${s.id}`);
  }
});

test('voices: four stages with the lens, roles and levers from the brief', () => {
  assert.deepEqual(STAGES.map((s) => s.lens), ['Go inwards', 'Manifest', 'Opportunities', 'Maximize']);
  assert.deepEqual(STAGES.map((s) => s.roles.length), [1, 3, 2, 1]);
  const levers = new Set(COMB_GLOSSARY.map((c) => c.lever));
  for (const s of STAGES) for (const c of s.comb) assert.ok(levers.has(c), c);
  assert.equal(HORIZONS.length, 4);
});

// ---- tone and structure of the written pages -----------------------------------------------------------------------

const dir = 'src/content/journey';
const pages = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => ({ f, raw: readFileSync(`${dir}/${f}`, 'utf8') }));
const split = (raw: string) => { const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); assert.ok(m); return { data: parse(m![1]), body: m![2] }; };

test('journey pages: six of them, with valid frontmatter and known figures', () => {
  assert.deepEqual(pages.map((p) => p.f).sort(), ['data-contract.md', 'index.md', 'journey.md', 'seams.md', 'simulator.md', 'voice.md']);
  for (const p of pages) {
    const { data } = split(p.raw);
    const r = journeySchema.safeParse(data);
    assert.ok(r.success, `${p.f}: ${r.success ? '' : JSON.stringify(r.error.issues)}`);
    for (const id of [...(data.before ?? []), ...(data.after ?? [])]) assert.ok((FIGURES as readonly string[]).includes(id), `${p.f}: ${id}`);
  }
  assert.equal(new Set(pages.map((p) => split(p.raw).data.order)).size, pages.length, 'orders are unique');
});

test('tone: no blame, no alarm, in any page', () => {
  const banned = /\b(overspent|overspending|wasted|failure|failed|bad habit|irresponsible|guilty|you must|you should have|deadline)\b/i;
  for (const p of pages) {
    const hit = split(p.raw).body.match(banned);
    assert.equal(hit, null, `${p.f} uses "${hit?.[0]}"`);
  }
});

test('links: pages use relative links only, so the base path can never break them', () => {
  for (const p of pages) {
    const { body } = split(p.raw);
    assert.ok(!/\]\(\//.test(body), `${p.f} has a root-relative Markdown link`);
    assert.ok(!/href="\//.test(body), `${p.f} has a root-relative href`);
  }
});

test('design: the journey stylesheet follows the system (no shadows, nothing bold)', () => {
  const css = readFileSync('src/styles/journey.css', 'utf8');
  assert.ok(!/box-shadow\s*:/.test(css), 'no shadows');
  assert.ok(!/font-weight\s*:\s*(5|6|7|8|9)\d\d|font-weight\s*:\s*bold/.test(css), 'nothing above 400');
});

test('design: fenced code is restyled light, so no page shows pale text on a dark block', () => {
  const css = readFileSync('src/styles/journey.css', 'utf8');
  const rule = css.match(/\.md pre\.astro-code \{[^}]*\}/)?.[0] ?? '';
  assert.match(rule, /background-color:\s*var\(--paper\)\s*!important/);
  assert.match(rule, /color:\s*var\(--ink\)\s*!important/);
  assert.match(css, /\.md pre\.astro-code span \{[^}]*color:\s*var\(--ink\)\s*!important/);
});
