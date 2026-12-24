// Frontmatter for src/content/journey/*.md. Figures are picked by id and drawn by the page template.
import { z } from 'astro/zod';

export const FIGURES = ['loop', 'seams', 'swimlane', 'softux', 'simulator', 'stages', 'comb', 'steps', 'types', 'migrate', 'gap'] as const;
export type FigureId = (typeof FIGURES)[number];

export const journeySchema = z.object({
  title: z.string().min(1),
  nav: z.string().min(1), // short label for the page switcher
  summary: z.string().min(1),
  order: z.number().int().nonnegative(),
  /** Drawn above the written text. */
  before: z.array(z.enum(FIGURES)).default([]),
  /** Drawn below the written text. */
  after: z.array(z.enum(FIGURES)).default([]),
});
export type JourneyFrontmatter = z.infer<typeof journeySchema>;
