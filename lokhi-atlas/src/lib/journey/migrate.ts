// Reading `lokhi_dreamlab_state` safely. Anything we do not understand is kept, not dropped.
import { NEVER_IN_LOOP, type DreamLabStateV2, type DreamStatus, type XpEntry } from './types.ts';

/** One Dream Lab coin becomes one XP, so the number a person already sees never goes down. */
export const COINS_TO_XP = 1;

const STATUSES: DreamStatus[] = ['exploring', 'active', 'completed', 'retired'];
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export interface MigrationReport {
  state: DreamLabStateV2;
  /** Plain-language notes for a quiet log line. Never shown as a warning to the user. */
  notes: string[];
}

/** Removes the keys a loop payload must never carry, wherever they sit. */
export function stripNeverInLoop<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripNeverInLoop) as unknown as T;
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if ((NEVER_IN_LOOP as readonly string[]).includes(k)) continue;
    out[k] = stripNeverInLoop(v);
  }
  return out as T;
}

export function migrateDreamLabState(raw: unknown, now: string = new Date().toISOString()): MigrationReport {
  const notes: string[] = [];
  const empty: DreamLabStateV2 = { version: 2, dreams: {}, loop: null, home: null, ledger: { entries: [] }, ui: {} };
  if (!isRecord(raw)) return { state: empty, notes: ['no saved state: starting fresh'] };

  const src = stripNeverInLoop(raw) as Record<string, unknown>;
  if (src.version === 2) return { state: { ...empty, ...(src as Partial<DreamLabStateV2>), version: 2 }, notes };

  const dreams: DreamLabStateV2['dreams'] = {};
  let coins = 0;
  const oldDreams = isRecord(src.dreams) ? src.dreams : {};
  for (const [id, d] of Object.entries(oldDreams)) {
    if (!isRecord(d)) continue;
    const status = STATUSES.includes(d.status as DreamStatus) ? (d.status as DreamStatus) : 'exploring';
    dreams[id] = {
      id,
      title: typeof d.title === 'string' ? d.title : id,
      status,
      target_jpy: typeof d.target === 'number' ? d.target : typeof d.target_jpy === 'number' ? d.target_jpy : null,
      target_date: typeof d.target_date === 'string' ? d.target_date : null,
    };
    if (typeof d.coins === 'number') coins += Math.max(0, d.coins);
  }
  if (typeof src.coins === 'number') coins += Math.max(0, src.coins);

  const entries: XpEntry[] = [];
  if (coins > 0) {
    entries.push({ id: 'migrated-coins', at: now, source: 'migrated_coins', amount: Math.round(coins * COINS_TO_XP), verified: true, tag: 'dream-lab', note: 'carried over from Dream Lab coins' });
    notes.push(`carried ${coins} coins over as ${Math.round(coins * COINS_TO_XP)} XP`);
  }

  // Everything else the old state held (pinned cards, board, expedition positions) is kept as it is.
  const known = new Set(['dreams', 'coins', 'version']);
  const ui: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) if (!known.has(k)) ui[k] = v;

  return { state: { ...empty, dreams, ledger: { entries }, ui }, notes };
}

/** The only shape that leaves the loop. Picks the allowed fields by name, so nothing extra can ride along. */
export function toLoopPayload<T extends Record<string, unknown>>(x: T, allowed: ReadonlyArray<keyof T>): Partial<T> {
  const out: Partial<T> = {};
  for (const k of allowed) if (k in x) out[k] = x[k];
  return out;
}
