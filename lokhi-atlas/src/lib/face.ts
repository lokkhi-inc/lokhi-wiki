// Everything shown on a card face besides the authored answers is computed here.
// Nothing in this file is hand-written per card.
import { EVIDENCE, MVP, positionState, type Problem } from './schema.ts';

export const STALE_DAYS = 90;
const DAY = 86_400_000;

// ATLAS_NOW pins the clock so builds and snapshot tests are reproducible.
export function atlasNow(): Date {
  const pinned = process.env.ATLAS_NOW;
  return pinned ? new Date(pinned) : new Date();
}

export function resolveFace(problem: Problem, now: Date = atlasNow()) {
  const { answers, spectrum, lokhi } = problem;

  const claim = problem.arguments.find((a) => a.id === answers.claims_lead);
  const gap = spectrum.gaps.find((g) => g.id === answers.gap_lead);
  const question = problem.open_questions.find((q) => q.id === answers.unknown_lead);
  if (!claim || !gap || !question) throw new Error(`Problem "${problem.id}": unresolved lead id (run npm run check)`);

  const build = answers.build_lead.map((id) => {
    const f = problem.features.find((x) => x.id === id);
    if (!f) throw new Error(`Problem "${problem.id}": unknown build_lead feature "${id}"`);
    return f;
  });

  const ageDays = Math.floor((now.getTime() - problem.updated.getTime()) / DAY);
  const levels = spectrum.levels.map((name, i) => ({
    name,
    covered: !!lokhi.stands_at && i >= lokhi.stands_at.from && i <= lokhi.stands_at.to,
  }));

  return {
    claim,
    gap,
    question,
    build,
    levels,
    stats: {
      claimsByEvidence: EVIDENCE.map((level) => ({ level, n: problem.arguments.filter((a) => a.evidence === level).length })).filter((x) => x.n > 0),
      solutions: spectrum.solutions.length,
      levelCount: spectrum.levels.length,
      gaps: spectrum.gaps.length,
      unverifiedSolutions: spectrum.solutions.filter((s) => s.verification === 'unverified').length,
      stance: lokhi.stance,
      positionState: positionState(lokhi),
      featuresByMvp: MVP.map((mvp) => ({ mvp, n: problem.features.filter((f) => f.mvp === mvp).length })).filter((x) => x.n > 0),
      openQuestions: problem.open_questions.filter((q) => q.status === 'open').length,
      leadOwner: question.owner ?? null,
      ageDays,
      stale: ageDays > STALE_DAYS,
    },
  };
}
