import { execFileSync } from 'node:child_process';

// Date (YYYY-MM-DD) of the last commit touching `file`, or null if it has none.
export function lastChanged(file: string | undefined): string | null {
  if (!file) return null;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim();
    return out || null;
  } catch {
    return null;
  }
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
