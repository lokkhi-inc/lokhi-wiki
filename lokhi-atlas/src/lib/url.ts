// Every internal link and asset goes through here, so the site works under any base path
// (e.g. https://<user>.github.io/<repo>/). The base is set in astro.config.mjs.
//
// This Astro project builds two sibling sections of the wiki: the atlas (/lokhi-atlas/) and the
// user journey (/user-journey/). Neither lives inside the other.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

const join = (prefix: string, path: string) => (path === '/' ? `${prefix}/` : `${prefix}${path.startsWith('/') ? path : `/${path}`}`);

/** A page or asset of the atlas: url('/models') -> '<base>/lokhi-atlas/models'. */
export const url = (path = '/'): string => join(`${base}/lokhi-atlas`, path);

/** A page of the wiki itself, outside the atlas: site('/user-journey/voice') -> '<base>/user-journey/voice'. */
export const site = (path = '/'): string => join(base, path);

/** The wiki home. */
export const wikiHome = (): string => `${base}/`;
