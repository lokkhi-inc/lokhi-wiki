// The six questions every user problem statement is labelled with, from the founders' notes.
// An empty answer means "not yet analyzed". Labels are never filled in without a basis.
import type { Comb, Statement } from './schema.ts';

export const STATEMENT_QUESTIONS = [
  { key: 'comb', label: 'Which COM-B components describe it?' },
  { key: 'avoidance', label: 'Is avoidance a factor, and why?' },
  { key: 'nudges', label: 'What nudges does COM-B prescribe?' },
  { key: 'models', label: 'Which models speak to it?' },
  { key: 'paths_out', label: 'What paths do we see out of it?' },
  { key: 'behavior_change', label: 'What behavior change do we support?' },
] as const;

export type QuestionKey = (typeof STATEMENT_QUESTIONS)[number]['key'];

export const COMB_LABEL: Record<Comb, string> = {
  'physical-capability': 'Physical capability',
  'psychological-capability': 'Psychological capability',
  'physical-opportunity': 'Physical opportunity',
  'social-opportunity': 'Social opportunity',
  'reflective-motivation': 'Reflective motivation',
  'automatic-motivation': 'Automatic motivation',
};

export function answersFor(s: Statement, key: QuestionKey): string[] {
  return key === 'comb' ? s.comb.map((c) => COMB_LABEL[c]) : s[key];
}

export function answeredCount(s: Statement): number {
  return STATEMENT_QUESTIONS.filter((q) => answersFor(s, q.key).length > 0).length;
}
