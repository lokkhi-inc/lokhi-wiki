// One XP ledger. Effort already made is never taken back: nothing here ever lowers the balance.
import type { XpEntry, XpLedger, XpSource } from './types.ts';

export const emptyLedger = (): XpLedger => ({ entries: [] });

export const balance = (l: XpLedger): number => l.entries.reduce((sum, e) => sum + Math.max(0, e.amount), 0);

export interface AwardInput { id: string; at: string; source: XpSource; amount: number; verified: boolean; tag?: string; note?: string }

/** Adds an entry once per id. Unverified work earns nothing yet: it is recorded with 0 and can be confirmed later. */
export function award(l: XpLedger, a: AwardInput): XpLedger {
  if (l.entries.some((e) => e.id === a.id)) return l;
  const amount = a.verified ? Math.max(0, Math.round(a.amount)) : 0;
  const entry: XpEntry = { id: a.id, at: a.at, source: a.source, amount, verified: a.verified, ...(a.tag ? { tag: a.tag } : {}), ...(a.note ? { note: a.note } : {}) };
  return { entries: [...l.entries, entry] };
}

/**
 * Undoing an action. A plan that was never confirmed simply disappears from the ledger.
 * A confirmed one keeps its XP and gets a note: the effort happened.
 */
export function undo(l: XpLedger, id: string): XpLedger {
  const e = l.entries.find((x) => x.id === id);
  if (!e) return l;
  if (!e.verified) return { entries: l.entries.filter((x) => x.id !== id) };
  return { entries: l.entries.map((x) => (x.id === id ? { ...x, note: 'action undone; the XP stays' } : x)) };
}
