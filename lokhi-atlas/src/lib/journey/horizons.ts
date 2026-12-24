// The four time horizons. One source for the swimlane and the journey page.
import type { CombLever, StageId } from './stages.ts';

export interface Horizon {
  id: 'first-session' | 'first-week' | 'first-month' | 'ongoing';
  name: string;
  arc: string;
  emotion: string;
  comb: CombLever[];
  voice: StageId[]; // how Lokhi's voice moves across the horizon
  screens: string[];
  dataIn: string[];
  dataOut: string[];
  reward: string;
}

export const HORIZONS: Horizon[] = [
  {
    id: 'first-session', name: 'First Session', arc: 'Curiosity → Grounded Gap',
    emotion: 'Curious and a little guarded. Wants to be met, not assessed.',
    comb: ['Psychological Capability', 'Reflective Motivation'],
    voice: ['visualize', 'dream'],
    screens: ['Guided Plan intro', 'Home', 'Dream Lab: Lokhi + owl chat', 'Dream Detail'],
    dataIn: ['Income', 'Expenses', 'Savings and debt baseline', 'One dream prompt'],
    dataOut: ['Surplus (or a tighter month)', 'Grounded baseline snapshot', 'Dream target and monthly gap (¥X/month)', 'First quests'],
    reward: 'First-loop badge + XP on the one ledger',
  },
  {
    id: 'first-week', name: 'First Week', arc: 'Gap → One Concrete Lever',
    emotion: 'Hopeful, wants one thing to try. Easily tired by long lists.',
    comb: ['Physical Opportunity', 'Reflective Motivation'],
    voice: ['dream', 'optimize', 'grow'],
    screens: ['Dream Lab sliders and scenarios', 'Optimize or Grow', 'Home'],
    dataIn: ['Scenario parameters', 'One or two recurring-spend or allocation changes', 'One Growth principle check'],
    dataOut: ['Updated close date', 'Realized or pledged monthly delta', 'Refreshed soft allocation view'],
    reward: 'Verified-action XP + the dream strip visibly moves',
  },
  {
    id: 'first-month', name: 'First Month', arc: 'Habit Formation and Second-Order Calibration',
    emotion: 'Settling in. Notices what the numbers did, wants it to feel steady.',
    comb: ['Psychological Capability', 'Automatic Motivation'],
    voice: ['visualize', 'optimize', 'grow'],
    screens: ['Home', 'Dream Detail (deep-linked)', 'Optimize or Grow'],
    dataIn: ['New cycle actuals', 'Stress tests', 'Multi-step quests'],
    dataOut: ['Gentle baseline refresh', 'Revised ¥X/month gap', 'Guided Plan milestone status'],
    reward: 'Streak XP + scenario comparisons and milestone markers',
  },
  {
    id: 'ongoing', name: 'Ongoing', arc: 'Compounding and Re-Prioritization',
    emotion: 'Familiar with it. Life changes, and the plan is allowed to change with it.',
    comb: ['Reflective Motivation', 'Social Opportunity'],
    voice: ['visualize', 'dream', 'optimize', 'grow'],
    screens: ['Home ↔ Dream Lab ↔ Optimize / Grow, in either direction'],
    dataIn: ['Cash-flow changes', 'Life events', 'Completed or retired dreams', 'Prompts'],
    dataOut: ['Surplus shared across several dreams', 'Second-order impact notes', 'A continuous journey map'],
    reward: 'Cumulative XP tiers, a completion record, a return-ordered optimization queue',
  },
];
