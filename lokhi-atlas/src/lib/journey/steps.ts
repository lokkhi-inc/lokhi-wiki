// The 20 steps of `guidedPlanJourney` (lokhi-mvp/app-data.js) with where each one lands in the loop.
// Titles, phases, action types and XP are the app's own. The routes, COM-B tags and copy hooks are the proposal.
import type { CombLever, StageId } from './stages.ts';

export interface JourneyStep {
  id: number;
  phase: string;
  title: string;
  actionType: 'info' | 'input' | 'simulate';
  xp: number;
  stage: StageId;
  route: string; // proposed deep link
  comb: CombLever[];
  weakness: string; // what this step meets, described without blame
  hook: string; // the copy idea, kind by default
}

export const JOURNEY_STEPS: JourneyStep[] = [
  { id: 1, phase: "Understand", title: "Welcome, Megha", actionType: "info", xp: 0, stage: "visualize", route: "/home#guided-plan", comb: ["Automatic Motivation", "Psychological Capability"], weakness: "Avoidance before starting", hook: "Take your time. You can pause anywhere and we will hold your place." },
  { id: 2, phase: "Understand", title: "Here's your starting picture", actionType: "info", xp: 10, stage: "visualize", route: "/home#snapshot", comb: ["Psychological Capability", "Automatic Motivation"], weakness: "Digit shock", hook: "Show ~¥8M saved first, the exact figure on tap. \"A very common place to start from.\"" },
  { id: 3, phase: "Understand", title: "What does 'financial freedom' mean to you?", actionType: "input", xp: 15, stage: "dream", route: "/dream-lab/new", comb: ["Reflective Motivation"], weakness: "Self-doubt about wanting things", hook: "There are no wrong answers, and you can change this later." },
  { id: 4, phase: "Protect", title: "Every plan starts with a floor", actionType: "info", xp: 0, stage: "visualize", route: "/home#floor", comb: ["Automatic Motivation"], weakness: "Worry about a bad month", hook: "A floor is there so a hard month lands softly." },
  { id: 5, phase: "Protect", title: "Your emergency fund", actionType: "info", xp: 20, stage: "visualize", route: "/home#emergency-fund", comb: ["Psychological Capability"], weakness: "Comparing against a target", hook: "\"Half way there\" leads. The remaining amount follows." },
  { id: 6, phase: "Protect", title: "Set your emergency fund pace", actionType: "simulate", xp: 25, stage: "dream", route: "/dream-lab/emergency-fund", comb: ["Physical Opportunity", "Reflective Motivation"], weakness: "Not knowing what is realistic", hook: "Slide until it feels easy. The close date moves with you." },
  { id: 7, phase: "Plan", title: "Where your money goes each month", actionType: "info", xp: 15, stage: "visualize", route: "/home#monthly-flow", comb: ["Psychological Capability"], weakness: "Fear of seeing spending", hook: "Start with what came in, then the shape of what went out. No verdicts." },
  { id: 8, phase: "Plan", title: "Give every yen a job", actionType: "input", xp: 25, stage: "dream", route: "/dream-lab/surplus-bridge", comb: ["Reflective Motivation", "Physical Opportunity"], weakness: "Idle money with no purpose attached", hook: "Jobs are suggestions you can move. Nothing is locked." },
  { id: 9, phase: "NISA Ninja", title: "Tax-free growth, explained", actionType: "info", xp: 15, stage: "grow", route: "/grow/nisa", comb: ["Psychological Capability"], weakness: "Jargon that makes people step back", hook: "One idea, one example, then a pause." },
  { id: 10, phase: "NISA Ninja", title: "Your NISA room this year", actionType: "info", xp: 20, stage: "grow", route: "/grow/nisa#room", comb: ["Psychological Capability", "Reflective Motivation"], weakness: "Reading unused room as a failing", hook: "Unused room is room still open to you." },
  { id: 11, phase: "NISA Ninja", title: "Set your NISA contribution", actionType: "simulate", xp: 40, stage: "grow", route: "/grow/nisa#contribution", comb: ["Physical Opportunity", "Reflective Motivation"], weakness: "All-or-nothing thinking", hook: "Try three small amounts side by side. Any of them counts." },
  { id: 12, phase: "Build", title: "What to do with remaining cash", actionType: "info", xp: 15, stage: "optimize", route: "/optimize/idle-cash", comb: ["Psychological Capability"], weakness: "Guilt about money sitting still", hook: "Cash that waited was also keeping you safe." },
  { id: 13, phase: "Build", title: "Set a cash-to-invest glide path", actionType: "simulate", xp: 30, stage: "grow", route: "/grow/glide-path", comb: ["Physical Opportunity", "Psychological Capability"], weakness: "Fear of a single wrong moment", hook: "Gradual means no single moment has to be right." },
  { id: 14, phase: "Grow", title: "A taxable strategy alongside NISA", actionType: "info", xp: 20, stage: "grow", route: "/grow/taxable", comb: ["Psychological Capability"], weakness: "Complexity overload", hook: "Only what comes next. The rest waits." },
  { id: 15, phase: "Grow", title: "Shape your portfolio", actionType: "input", xp: 35, stage: "grow", route: "/grow/portfolio", comb: ["Reflective Motivation"], weakness: "Feeling unqualified to choose", hook: "Here is a starting mix. Change any part of it." },
  { id: 16, phase: "Grow", title: "See it compound", actionType: "simulate", xp: 30, stage: "grow", route: "/grow/compound", comb: ["Psychological Capability", "Reflective Motivation"], weakness: "Short horizons", hook: "Show this year and next year together: the second-order view." },
  { id: 17, phase: "Optimize", title: "A quick protection check", actionType: "input", xp: 20, stage: "optimize", route: "/optimize/protection", comb: ["Physical Opportunity", "Automatic Motivation"], weakness: "Anxiety about gaps", hook: "Covered items first. Open ones are phrased as options." },
  { id: 18, phase: "Optimize", title: "Two more opportunities found", actionType: "info", xp: 25, stage: "optimize", route: "/optimize/opportunities", comb: ["Physical Opportunity"], weakness: "Leaks that are hard to see", hook: "Pick one that feels easy. None is urgent." },
  { id: 19, phase: "Financial Freedom", title: "Before and after", actionType: "info", xp: 40, stage: "visualize", route: "/home#before-after", comb: ["Automatic Motivation", "Reflective Motivation"], weakness: "Not noticing progress", hook: "Lead with what moved. Starting point shown as a place, not a score." },
  { id: 20, phase: "Financial Freedom", title: "Your plan is live", actionType: "info", xp: 200, stage: "visualize", route: "/home#journey-map", comb: ["Reflective Motivation", "Social Opportunity"], weakness: "Ending on a verdict", hook: "Lands on Home with the dream strip moving. Lokhi checks in; the owl stays close." },
];

export const TOTAL_STEP_XP = JOURNEY_STEPS.reduce((n, s) => n + s.xp, 0);
