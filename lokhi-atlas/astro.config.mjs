// @ts-check
import { defineConfig } from 'astro/config';

// One Astro project, two sibling sections of the wiki: /lokhi-atlas/ and /user-journey/.
// WIKI_BASE is the path the whole wiki is hosted under: '' at the domain root, '/<repo>' on a GitHub Pages
// project site. `make build` sets it from the git remote. Locally, `npm run dev` serves at the root.
// Markdown pages use relative links (see CLAUDE.md), so no Markdown plugin or extra package is needed.
export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  base: process.env.WIKI_BASE || '/',
  // No syntax-highlighting theme: Shiki paints code blocks dark with inline colours. Plain blocks take the page's own
  // paper and ink (see `.md pre` in journey.css).
  markdown: { syntaxHighlight: false },
});
