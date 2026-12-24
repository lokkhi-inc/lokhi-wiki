// The Loop & Gap Simulator's brain. Pure functions, so the page renders the same numbers at build time and in the browser.
import { computeGap, formatApprox, formatExact, type GapResult } from './gap.ts';
import { award, balance, undo } from './ledger.ts';
import { stageById, type StageId } from './stages.ts';
import type { Provenance, XpLedger } from './types.ts';

export interface Preset { id: string; title: string; target_jpy: number; saved_jpy: number; months: number; surplus_jpy: number }

// Surplus figures follow lokhi-mvp mock data: ¥900,000 in, ¥470,000 out, ¥430,000 left.
export const PRESETS: Preset[] = [
  { id: 'family-trip', title: 'A family trip', target_jpy: 1_200_000, saved_jpy: 300_000, months: 12, surplus_jpy: 430_000 },
  { id: 'home-deposit', title: 'A home deposit', target_jpy: 6_000_000, saved_jpy: 1_400_000, months: 18, surplus_jpy: 430_000 },
  { id: 'tighter-month', title: 'A home deposit, in a tighter month', target_jpy: 6_000_000, saved_jpy: 1_400_000, months: 36, surplus_jpy: 60_000 },
];

export interface ActionDef { id: 'optimize' | 'grow'; label: string; detail: string; delta_jpy: number; xp: number }
export const ACTIONS: ActionDef[] = [
  { id: 'optimize', label: 'Review recurring subscriptions', detail: 'Optimize · a quiet leak, found, not blamed', delta_jpy: 12_000, xp: 25 },
  { id: 'grow', label: 'Set a small automatic NISA top-up', detail: 'Grow · second-order: it also compounds', delta_jpy: 20_000, xp: 30 },
];
export const FIRST_LOOP_XP = 50;

export interface SimState {
  presetId: string;
  surplus_jpy: number;
  saved_jpy: number;
  months: number;
  stage: StageId;
  pledged: { optimize: boolean; grow: boolean };
  done: { optimize: boolean; grow: boolean };
  ledger: XpLedger;
}

export const presetById = (id: string): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[1];

export function initialState(presetId = 'home-deposit'): SimState {
  const p = presetById(presetId);
  return { presetId: p.id, surplus_jpy: p.surplus_jpy, saved_jpy: p.saved_jpy, months: p.months, stage: 'visualize', pledged: { optimize: false, grow: false }, done: { optimize: false, grow: false }, ledger: { entries: [] } };
}

const extra = (s: SimState): number => ACTIONS.reduce((n, a) => n + (s.pledged[a.id] || s.done[a.id] ? a.delta_jpy : 0), 0);

export interface SimView {
  gap: GapResult;
  target_jpy: number;
  provenance: Provenance;
  aha: string;
  homeLine: string;
  bridge: { gapPct: number; availablePct: number }; // widths for the soft bar, 0..100
  route: string; // the Dream Lab deep link this would open
  strip: { from: number; to: number; delta: number }; // Home dream strip progress, in %, after one month of this plan
  lokhi: string;
  owl: string;
  xp: number;
  xpLines: Array<{ id: string; text: string }>;
}

const rounded = (n: number) => Math.round(n);

export function computeView(s: SimState): SimView {
  const p = presetById(s.presetId);
  const ex = extra(s);
  const gap = computeGap({ target_jpy: p.target_jpy, saved_jpy: s.saved_jpy, months: s.months, monthly_surplus_jpy: s.surplus_jpy, extra_monthly_jpy: ex });
  const anyEstimate = ACTIONS.some((a) => s.pledged[a.id] && !s.done[a.id]);
  const provenance: Provenance = anyEstimate ? 'gentle_estimate' : 'verified';

  const gapTxt = formatExact(gap.monthly_gap_jpy);
  let aha: string;
  if (gap.remaining_jpy === 0) aha = 'This dream is already funded. Nothing is needed each month.';
  else if (gap.covered) aha = `Saving ${gapTxt}/month closes this gap, and you already have ${formatExact(gap.available_jpy)} surplus.`;
  else aha = `Saving ${gapTxt}/month closes this gap. You have ${formatExact(gap.available_jpy)} of room each month, so ${formatExact(gap.short_jpy)} more would close it. One small action below could help.`;

  const homeLine = s.surplus_jpy < 0
    ? `Home: a tighter month, about ${formatApprox(-s.surplus_jpy)} less than the month's costs. Saved for this dream: ${formatApprox(s.saved_jpy)}.`
    : `Home: ${formatApprox(s.surplus_jpy)}/month left over. Saved for this dream: ${formatApprox(s.saved_jpy)}.`;

  const top = Math.max(gap.monthly_gap_jpy, gap.available_jpy, 1);
  const from = p.target_jpy > 0 ? (s.saved_jpy / p.target_jpy) * 100 : 0;
  const to = p.target_jpy > 0 ? ((s.saved_jpy + Math.min(gap.available_jpy, gap.monthly_gap_jpy || gap.available_jpy)) / p.target_jpy) * 100 : 0;

  const st = stageById(s.stage);
  const lokhi = s.stage === 'dream' && gap.covered && gap.remaining_jpy > 0
    ? 'This is within reach. Would you like to see what the first month looks like?'
    : s.stage === 'optimize' && !gap.covered
      ? 'There is a little room to find. Here is one easy place to look first.'
      : st.lokhi;
  const owl = gap.tighter_month ? "This month is tighter. That's information, not a mistake. We can go slowly." : st.owl;

  const xpLines = s.ledger.entries.map((e) => ({
    id: e.id,
    text: e.amount > 0 ? `+${e.amount} XP · ${e.note ?? label(e.id)}` : `planned · ${label(e.id)} (earns XP once confirmed)`,
  }));

  return {
    gap, target_jpy: p.target_jpy, provenance, aha, homeLine,
    bridge: { gapPct: rounded((gap.monthly_gap_jpy / top) * 100), availablePct: rounded((gap.available_jpy / top) * 100) },
    route: `/dream-lab/${p.id}`,
    strip: { from: rounded(from), to: rounded(Math.min(100, to)), delta: Math.max(0, rounded(Math.min(100, to)) - rounded(from)) },
    lokhi, owl, xp: balance(s.ledger), xpLines,
  };
}

function label(id: string): string {
  if (id === 'first-loop') return 'first loop badge';
  const a = ACTIONS.find((x) => x.id === id);
  return a ? a.label.toLowerCase() : id;
}

/** Plan an action (an estimate, no XP). Planning again, or undoing, is always allowed. */
export function togglePlan(s: SimState, id: 'optimize' | 'grow', at: string): SimState {
  const on = !s.pledged[id];
  const pledged = { ...s.pledged, [id]: on };
  let ledger = s.ledger;
  if (on) ledger = award(ledger, { id, at, source: id, amount: 0, verified: false });
  else ledger = undo(ledger, id);
  return { ...s, pledged, done: { ...s.done, [id]: on ? s.done[id] : false }, ledger };
}

/** Confirm an action: XP is awarded once, on the one ledger. The first confirmed action also closes the first loop. */
export function confirmAction(s: SimState, id: 'optimize' | 'grow', at: string): SimState {
  if (s.done[id]) return s;
  const a = ACTIONS.find((x) => x.id === id);
  if (!a) return s;
  const withoutPlan = { entries: s.ledger.entries.filter((e) => e.id !== id) };
  let ledger = award(withoutPlan, { id, at, source: id, amount: a.xp, verified: true });
  if (!s.done.optimize && !s.done.grow) ledger = award(ledger, { id: 'first-loop', at, source: 'badge', amount: FIRST_LOOP_XP, verified: true });
  return { ...s, pledged: { ...s.pledged, [id]: true }, done: { ...s.done, [id]: true }, ledger };
}
