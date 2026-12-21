// Display labels. The UI shows these, never raw ids or enum values.
import type { PositionState } from './schema.ts';

export const QUESTIONS = [
  { key: 'problem', label: 'What is it, for whom, when?' },
  { key: 'claims', label: 'Why do we believe it?' },
  { key: 'exists', label: 'What already exists?' },
  { key: 'position', label: 'Where does Lokhi stand?' },
  { key: 'build', label: 'What will we make?' },
  { key: 'unknown', label: "What don't we know?" },
] as const;

export const FOUNDERS_LABEL = 'Needs from founders';
export const STRIP_LEGEND = 'Shaded: where Lokhi covers';
export const EMPTY_BUILD = 'Nothing in the MVP yet';

export const LEAD_LABEL = { claim: 'Lead claim', gap: 'Biggest gap', unknown: 'Lead unknown' } as const;

export const EVIDENCE_LABEL: Record<string, string> = {
  stated: 'Stated',
  assumed: 'Assumed',
  model: 'Model-based',
  secondary: 'Secondary source',
  verified: 'Verified',
};

export const STANCE_LABEL: Record<string, string> = {
  solve: 'Solve',
  integrate: 'Integrate',
  partial: 'Partial',
  'out-of-scope': 'Out of scope',
  undecided: 'Undecided',
};

export const POSITION_LABEL: Record<PositionState, string> = {
  agreed: 'Agreed',
  proposed: 'Proposed, not agreed',
  undecided: 'Undecided',
};

export const MVP_LABEL: Record<string, string> = {
  in: 'In MVP',
  candidate: 'Candidate',
  later: 'Later',
  no: 'Not doing',
};

export const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  reviewed: 'Reviewed',
  agreed: 'Agreed',
};

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
