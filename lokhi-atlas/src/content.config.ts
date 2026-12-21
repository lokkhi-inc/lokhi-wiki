import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { categorySchema, problemRules, problemSchema, statementCategorySchema, statementSchema } from './lib/schema.ts';

const problems = defineCollection({
  loader: glob({
    pattern: '*.md',
    base: './src/content/problems',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: problemSchema.superRefine((problem, ctx) => {
    for (const p of problemRules(problem)) ctx.addIssue({ code: 'custom', path: p.path, message: p.message });
  }),
});

const categories = defineCollection({
  loader: file('src/content/categories.yaml'),
  schema: categorySchema,
});

const statementCategories = defineCollection({
  loader: file('src/content/statement-categories.yaml'),
  schema: statementCategorySchema,
});

const statements = defineCollection({
  loader: file('src/content/statements.yaml'),
  schema: statementSchema,
});

export const collections = { problems, categories, statementCategories, statements };
