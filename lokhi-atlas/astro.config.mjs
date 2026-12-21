// @ts-check
import { defineConfig } from 'astro/config';

// The atlas is served as a subpath of the wiki: <wiki root>/lokhi-atlas/.
// ATLAS_BASE overrides it (the Pages workflow sets /<repo>/lokhi-atlas).
export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  base: process.env.ATLAS_BASE || '/lokhi-atlas',
});
