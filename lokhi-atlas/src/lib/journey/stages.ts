// The four voices of Lokhi. One source for the diagram, the voice guide, the tables and the simulator.

export type CombLever =
  | 'Psychological Capability' | 'Physical Capability'
  | 'Physical Opportunity' | 'Social Opportunity'
  | 'Reflective Motivation' | 'Automatic Motivation';

export type StageId = 'visualize' | 'dream' | 'optimize' | 'grow';

export interface Stage {
  id: StageId;
  n: string;
  name: string;
  surface: string; // where it lives in the app
  lens: string;
  roles: string[];
  comb: CombLever[];
  weakness: string; // the pattern we meet, described without blame
  lokhi: string; // sample line, Fairy Godmother voice
  owl: string; // sample line, owl companion
}

export const STAGES: Stage[] = [
  {
    id: 'visualize', n: '01', name: 'Visualize & Analyze', surface: 'Home', lens: 'Go inwards', roles: ['Mirror'],
    comb: ['Psychological Capability', 'Automatic Motivation'],
    weakness: 'Digit shock, avoidance, looking away from the numbers',
    lokhi: "Let's look at this together, slowly. There's nothing here to fix today.",
    owl: "Numbers are just a map. I'll keep the exact ones safe until you want them.",
  },
  {
    id: 'dream', n: '02', name: 'Dream', surface: 'Dream Lab', lens: 'Manifest', roles: ['Courage', 'Guidance', 'Motivator'],
    comb: ['Reflective Motivation', 'Physical Opportunity'],
    weakness: 'Self-doubt, goals that shrink before they are said, wishes with no number beside them',
    lokhi: 'What would you love to make room for? Say it your way. We can find the numbers after.',
    owl: 'A small dream is still a real one.',
  },
  {
    id: 'optimize', n: '03', name: 'Identify Opportunities', surface: 'Optimize', lens: 'Opportunities', roles: ['Guide', 'Mentor'],
    comb: ['Physical Opportunity', 'Automatic Motivation'],
    weakness: 'Leaks that are hard to see, cuts made out of guilt, stigma around festive or self-care spending',
    lokhi: 'I found a couple of quiet wins. Pick one that feels easy, and leave the rest.',
    owl: 'Spending that brought you joy stays. We are only looking for leaks.',
  },
  {
    id: 'grow', n: '04', name: 'Grow Wealth', surface: 'Grow', lens: 'Maximize', roles: ['Educator'],
    comb: ['Psychological Capability', 'Reflective Motivation'],
    weakness: 'Short horizons, missing the second-order trade-off',
    lokhi: "Here's how a small, steady habit grows. It's fine to start small.",
    owl: "Today's choice also shapes next year. Let's look at both.",
  },
];

export const stageById = (id: StageId): Stage => STAGES.find((s) => s.id === id) ?? STAGES[0];

export interface CombTerm { lever: CombLever; group: 'Capability' | 'Opportunity' | 'Motivation'; meaning: string; inLokhi: string }

export const COMB_GLOSSARY: CombTerm[] = [
  { lever: 'Psychological Capability', group: 'Capability', meaning: 'Reading numbers without panic, weighing a trade-off, applying first- and second-order thinking.', inLokhi: 'Approximate numbers first, exact on tap. One idea per screen. "What changes if…" instead of "you should".' },
  { lever: 'Physical Capability', group: 'Capability', meaning: 'Being able to do the thing with the hands, eyes and time one actually has.', inLokhi: 'Large tap targets, one-thumb flows, nothing that needs a spreadsheet or a long session.' },
  { lever: 'Physical Opportunity', group: 'Opportunity', meaning: 'The right prompt, at the right place, with the next step already within reach.', inLokhi: 'Deep links, inline simulations, "here is how to streamline this" buttons on every summary.' },
  { lever: 'Social Opportunity', group: 'Opportunity', meaning: 'A setting where talking about money is ordinary and nobody is judged.', inLokhi: 'Stigma-free framing, the owl as a calm presence, intent tags such as "festive" and "self-care".' },
  { lever: 'Reflective Motivation', group: 'Motivation', meaning: 'Conscious plans: what I want, why, and what I choose.', inLokhi: 'Dream-to-surplus bridge, values-led entry lines, picking between scenarios.' },
  { lever: 'Automatic Motivation', group: 'Motivation', meaning: 'Feelings that happen before thinking: fear, shame, relief, warmth.', inLokhi: 'Soft visuals, an unhurried rhythm, owl reassurance, one XP feedback that always moves forward.' },
];
