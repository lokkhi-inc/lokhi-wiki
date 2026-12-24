// Lokhi loop data contract. This file is the source of truth: the wiki's Data contract page renders it as written.
// Everything is in whole yen. Money fields end in `_jpy`. Nothing here carries a score, a grade or a clock:
// `health_score` and `as_of_date` are deliberately absent from every payload in the loop.

/** How sure we are of a number. Shown to the user in plain words: "estimate" or "confirmed". */
export type Provenance = 'verified' | 'imported' | 'gentle_estimate' | 'unverified';

/** Home to Dream Lab. What Home already knows, handed over as it is. */
export interface HomeToDreamLab {
  monthly_surplus_jpy: number; // may be negative: that is a tighter month, not an error
  liquid_savings_jpy: number;
  provenance: Provenance;
}

/** Dream Lab to the loop. Where the chosen dream stands against real numbers. */
export interface DreamLabLoopState {
  active_dream_id: string;
  target_jpy: number;
  target_date: string; // YYYY-MM-DD
  monthly_gap_jpy: number; // what it takes per month to arrive on target_date; 0 when already covered
  selected_scenario_id: string | null;
  provenance: Provenance;
}

/** Optimize or Grow back to Home and Dream Lab. One small action, with its honest size. */
export interface ActionResult {
  action_id: string;
  source: 'optimize' | 'grow';
  estimated_monthly_delta_jpy: number; // positive = more room per month
  completed_at: string | null; // null while it is only a plan
  xp_awarded: number; // 0 until the action is confirmed
  provenance: Provenance;
}

export type XpSource = 'guided_step' | 'quest' | 'optimize' | 'grow' | 'streak' | 'badge' | 'migrated_coins';

/** The one reward currency. No second wallet: `tag` is cosmetic only and never carries a balance. */
export interface XpEntry {
  id: string;
  at: string; // ISO timestamp
  source: XpSource;
  amount: number; // always >= 0: effort already made is never taken back
  verified: boolean;
  tag?: string;
  note?: string; // e.g. "action undone; the XP stays"
}

export interface XpLedger {
  entries: XpEntry[];
}

export type DreamStatus = 'exploring' | 'active' | 'completed' | 'retired';

/** `lokhi_dreamlab_state` after the migration. v1 is whatever the app wrote before, see migrate.ts. */
export interface DreamLabStateV2 {
  version: 2;
  dreams: Record<string, { id: string; title: string; status: DreamStatus; target_jpy: number | null; target_date: string | null }>;
  loop: DreamLabLoopState | null;
  home: HomeToDreamLab | null;
  ledger: XpLedger;
  /** Free-form, untouched by the migration: pinned task cards, board, expedition positions. */
  ui: Record<string, unknown>;
}

/** Keys that must never appear in a loop payload. The migration strips them if an older state carries them. */
export const NEVER_IN_LOOP = ['health_score', 'as_of_date'] as const;

export const STORAGE_KEYS = {
  dreamLab: 'lokhi_dreamlab_state',
  home: 'lokhi_state',
  guided: 'lokhi_guided_journey',
  /** The wiki simulator's own key: it never touches the app's keys. */
  simulator: 'lokhi_journey_sim_v1',
} as const;
