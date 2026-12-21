// Content model for lokhi-atlas. Shared by src/content.config.ts (Astro build)
// and scripts/validate.ts (npm run check), so both enforce the same rules.
//
// Adding a `journey` type later: define a journeySchema here whose beats hold
// { problem: id, argument?: id }, add a `journeys` collection in content.config.ts,
// and resolve beat references against buildIndex() in src/lib/validate.ts.
import { z } from 'astro/zod';

export const VERIFICATION = ['verified', 'secondary', 'unverified'] as const;
export const EVIDENCE = ['stated', 'assumed', 'model', 'secondary', 'verified'] as const;
export const STANCES = ['solve', 'integrate', 'partial', 'out-of-scope', 'undecided'] as const;
export const MVP = ['in', 'candidate', 'later', 'no'] as const;
export const CARD_STATUS = ['draft', 'reviewed', 'agreed'] as const;

export type Verification = (typeof VERIFICATION)[number];
export type Stance = (typeof STANCES)[number];
export type Mvp = (typeof MVP)[number];

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ids must be lowercase kebab-case');
const text = z.string().trim().min(1, 'must not be empty');
const verification = z.enum(VERIFICATION);

export const categorySchema = z.strictObject({
  id,
  title: text,
  description: z.string().optional(),
});

export const argumentSchema = z.strictObject({
  id,
  claim: text,
  basis: text,
  evidence: z.enum(EVIDENCE),
  source: id.optional(),
});

export const solutionSchema = z.strictObject({
  name: text,
  // Index into spectrum.levels; null means not yet placed on the axis.
  level: z.number().int().min(0).nullable(),
  solves: text,
  limits: text,
  source: id,
  verification,
});

export const gapSchema = z.strictObject({
  id,
  gap: text,
  // One of EVIDENCE, or a free-text description that then needs `verification`.
  evidence: text,
  verification: verification.optional(),
  source: id.optional(),
});

const standsAt = z.strictObject({
  from: z.number().int().min(0),
  to: z.number().int().min(0),
});

export const historySchema = z.strictObject({
  date: z.coerce.date(),
  stands_at: standsAt,
  note: text,
});

export const featureSchema = z.strictObject({
  id,
  title: text,
  mvp: z.enum(MVP),
  supports: z.array(id),
  depends: text.optional(),
});

export const sourceSchema = z.strictObject({
  id,
  title: text,
  url: z.url(),
  verification,
});

export const questionSchema = z.strictObject({
  id,
  question: text,
  owner: text.optional(),
  // Feature ids this question blocks.
  blocks: z.array(id).default([]),
  status: z.enum(['open', 'resolved']).default('open'),
});

const short = text.max(140, 'must be 140 characters or fewer');

// The six answers shown on the card face. Stats beside them are generated (src/lib/face.ts).
export const answersSchema = z.strictObject({
  problem: short,
  claims_lead: id,
  gap_lead: id,
  position: short,
  build_lead: z.array(id),
  unknown_lead: id,
  decision_needed: short.optional(),
});

export const problemSchema = z.strictObject({
  type: z.literal('problem'),
  id,
  title: text,
  category: id,
  status: z.enum(CARD_STATUS),
  updated: z.coerce.date(),
  summary: text,
  answers: answersSchema,
  who: z.array(text),
  life_events: z.array(text),
  resource_pools: z.array(text),
  arguments: z.array(argumentSchema),
  spectrum: z.strictObject({
    axis: text,
    levels: z.array(text),
    solutions: z.array(solutionSchema),
    gaps: z.array(gapSchema),
  }),
  lokhi: z.strictObject({
    stance: z.enum(STANCES),
    // Only the founder sets this to true. See CLAUDE.md.
    decided: z.boolean(),
    stands_at: standsAt.nullable(),
    rationale: z.string(),
    not_taking: z.array(text),
    history: z.array(historySchema),
  }),
  features: z.array(featureSchema),
  open_questions: z.array(questionSchema),
  sources: z.array(sourceSchema),
});

export type Problem = z.infer<typeof problemSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Solution = z.infer<typeof solutionSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type Question = z.infer<typeof questionSchema>;

export type PositionState = 'agreed' | 'proposed' | 'undecided';
export function positionState(lokhi: Problem['lokhi']): PositionState {
  return lokhi.decided ? 'agreed' : lokhi.stance === 'undecided' ? 'undecided' : 'proposed';
}

export interface RuleError {
  path: (string | number)[];
  message: string;
}

const VERIFICATION_RANK: Record<Verification, number> = { unverified: 0, secondary: 1, verified: 2 };

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  return ids.filter((x) => (seen.has(x) ? true : (seen.add(x), false)));
}

// Rules that span fields within one card. Cross-card rules live in validate.ts.
export function problemRules(problem: Problem): RuleError[] {
  const out: RuleError[] = [];
  const add = (path: RuleError['path'], message: string) => out.push({ path, message });

  const argIds = new Set(problem.arguments.map((a) => a.id));
  const sources = new Map(problem.sources.map((s) => [s.id, s]));
  const levelCount = problem.spectrum.levels.length;

  for (const [key, list] of [
    ['arguments', problem.arguments],
    ['features', problem.features],
    ['sources', problem.sources],
    ['gaps', problem.spectrum.gaps],
    ['open_questions', problem.open_questions],
  ] as const) {
    for (const d of duplicates(list.map((x) => x.id))) add([key], `duplicate id "${d}"`);
  }

  problem.arguments.forEach((a, i) => {
    if (a.source && !sources.has(a.source)) add(['arguments', i, 'source'], `unknown source id "${a.source}"`);
  });

  problem.features.forEach((f, i) => {
    if (f.supports.length === 0) add(['features', i, 'supports'], `feature "${f.id}" supports no argument`);
    for (const s of f.supports) {
      if (!argIds.has(s)) add(['features', i, 'supports'], `feature "${f.id}" supports unknown argument id "${s}"`);
    }
    if (f.mvp === 'in' && !problem.lokhi.decided) {
      add(['features', i, 'mvp'], `feature "${f.id}" is mvp "in" but lokhi.decided is false`);
    }
  });

  problem.spectrum.solutions.forEach((s, i) => {
    const src = sources.get(s.source);
    if (!src) {
      add(['spectrum', 'solutions', i, 'source'], `solution "${s.name}" cites unknown source id "${s.source}"`);
    } else if (VERIFICATION_RANK[s.verification] > VERIFICATION_RANK[src.verification]) {
      add(
        ['spectrum', 'solutions', i, 'verification'],
        `solution "${s.name}" is marked ${s.verification} but its source "${src.id}" is only ${src.verification}`,
      );
    }
    if (s.level !== null && s.level >= levelCount) {
      add(['spectrum', 'solutions', i, 'level'], `level ${s.level} is outside spectrum.levels (0-${levelCount - 1})`);
    }
  });

  problem.spectrum.gaps.forEach((g, i) => {
    if (g.source && !sources.has(g.source)) add(['spectrum', 'gaps', i, 'source'], `unknown source id "${g.source}"`);
    if (!(EVIDENCE as readonly string[]).includes(g.evidence) && !g.verification) {
      add(['spectrum', 'gaps', i, 'verification'], `gap with free-text evidence "${g.evidence}" needs a verification status`);
    }
  });

  const checkRange = (path: RuleError['path'], r: { from: number; to: number }) => {
    if (r.from > r.to) add(path, `stands_at.from (${r.from}) is after stands_at.to (${r.to})`);
    if (r.to >= levelCount) add(path, `stands_at.to (${r.to}) is outside spectrum.levels (0-${levelCount - 1})`);
  };

  const { lokhi } = problem;
  if (lokhi.rationale.trim() === '') add(['lokhi', 'rationale'], `stance "${lokhi.stance}" has no rationale`);
  if (lokhi.stands_at) checkRange(['lokhi', 'stands_at'], lokhi.stands_at);
  else if (['solve', 'integrate', 'partial'].includes(lokhi.stance)) {
    add(['lokhi', 'stands_at'], `stance "${lokhi.stance}" needs stands_at on the spectrum`);
  }
  lokhi.history.forEach((h, i) => checkRange(['lokhi', 'history', i, 'stands_at'], h.stands_at));

  const gapIds = new Set(problem.spectrum.gaps.map((g) => g.id));
  const questionIds = new Set(problem.open_questions.map((q) => q.id));
  const featureById = new Map(problem.features.map((f) => [f.id, f]));
  const { answers } = problem;

  if (!argIds.has(answers.claims_lead)) add(['answers', 'claims_lead'], `unknown argument id "${answers.claims_lead}"`);
  if (!gapIds.has(answers.gap_lead)) add(['answers', 'gap_lead'], `unknown gap id "${answers.gap_lead}"`);
  if (!questionIds.has(answers.unknown_lead)) add(['answers', 'unknown_lead'], `unknown question id "${answers.unknown_lead}"`);
  answers.build_lead.forEach((fid, i) => {
    const f = featureById.get(fid);
    if (!f) add(['answers', 'build_lead', i], `unknown feature id "${fid}"`);
    else if (f.mvp !== 'in' && f.mvp !== 'candidate') {
      add(['answers', 'build_lead', i], `feature "${fid}" has mvp "${f.mvp}"; build_lead takes only in or candidate`);
    }
  });
  problem.open_questions.forEach((q, i) => {
    for (const fid of q.blocks) if (!featureById.has(fid)) add(['open_questions', i, 'blocks'], `unknown feature id "${fid}"`);
  });

  if (!answers.decision_needed) {
    const blocker = problem.open_questions.find(
      (q) => q.status === 'open' && q.blocks.some((fid) => featureById.get(fid)?.mvp === 'in'),
    );
    if (!lokhi.decided) {
      add(['answers', 'decision_needed'], 'decision_needed is required while the position is not agreed (lokhi.decided is false)');
    } else if (blocker) {
      add(['answers', 'decision_needed'], `decision_needed is required: open question "${blocker.id}" blocks an mvp "in" feature`);
    }
  }

  return out;
}

// ---- User problem statements: first-person statements, categorized, with analysis labels. ----

// The six COM-B components (Capability, Opportunity, Motivation, each split in two).
export const COMB = [
  'physical-capability',
  'psychological-capability',
  'physical-opportunity',
  'social-opportunity',
  'reflective-motivation',
  'automatic-motivation',
] as const;
export type Comb = (typeof COMB)[number];

export const statementCategorySchema = z.strictObject({ id, title: text, order: z.number().int().min(1) });

export const statementSchema = z.strictObject({
  id,
  text,
  // First entry is the primary category; a statement may belong to more than one.
  categories: z.array(id).min(1),
  // Analysis labels. Empty means "not yet analyzed", never "not applicable".
  comb: z.array(z.enum(COMB)).default([]),
  avoidance: z.array(text).default([]),
  nudges: z.array(text).default([]),
  models: z.array(text).default([]),
  paths_out: z.array(text).default([]),
  behavior_change: z.array(text).default([]),
});

export type Statement = z.infer<typeof statementSchema>;
export type StatementCategory = z.infer<typeof statementCategorySchema>;
