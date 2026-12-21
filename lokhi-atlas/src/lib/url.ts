// Every internal link and asset goes through here so the atlas works under any base path
// (e.g. https://<user>.github.io/<repo>/lokhi-atlas/). The base is set in astro.config.mjs.
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Atlas-internal path, e.g. url('/models') -> '/lokhi-atlas/models'. */
export const url = (path = '/'): string => (path === '/' ? `${base}/` : `${base}${path.startsWith('/') ? path : `/${path}`}`);

/** The wiki home one level above the atlas (the atlas lives at <wiki>/lokhi-atlas/). */
export const wikiHome = (): string => `${base.replace(/\/lokhi-atlas$/, '')}/`;
