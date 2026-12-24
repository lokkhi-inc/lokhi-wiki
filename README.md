# Lokhi wiki

A wiki-style guide and research hub for Lokhi, styled with the Hairline Almanac design system
([`docs/Design.md`](docs/Design.md)). It deploys as a single GitHub Pages site.

| Path | What it is |
|---|---|
| `/` (`index.html`) | Landing hub: cards linking to each section |
| `/lokhi-atlas/` | The Lokhi Atlas loop |
| `/user-journey/` | The user journey: overview, the loop and four time horizons, voice and COM-B guide, seams and fixes, data contract, and an interactive simulator. A section of its own, built by the same Astro project as the atlas |
| `/visualization-capabilities/` | Case studies: buttons along the top switch between them; case study 1 (Mom's expenditures) is the default, 2 is TBD |
| `/user-classification/` | TBD placeholder |
| `logo/` | The wiki logo (`lokhi-logo.png`) and `lokhi-mark.png`, the square crop used in the header and as the favicon |
| `assets/` | Shared wiki stylesheet, line icons, and `tab.css`, the one pill-tab style shared with the case study |

The wiki pages are plain HTML/CSS with relative links, so there is nothing to install for them.
The atlas is an Astro project (see [`lokhi-atlas/CLAUDE.md`](lokhi-atlas/CLAUDE.md)) and needs Node 22+.
It uses the same Hairline Almanac tokens as the wiki; its sub-page styles live in `lokhi-atlas/src/styles/hairline.css` and the loop diagram in `lokhi-atlas/atlas-loop.html`.

## Make targets

| Command | What it does |
|---|---|
| `make build` (alias `make build-all`) | Builds the atlas and assembles the whole site into `_site/` (git-ignored), with the atlas at `lokhi-atlas/`, `user-journey/` and the other sections untouched, then checks every internal link. |
| `make preview` | Builds, then serves `_site/` at `http://localhost:8000/<repo>/`, the same subpath GitHub Pages uses, so broken subpaths show up before you deploy. `PORT=9000 make preview` changes the port. |
| `make deploy` (alias `make deploy-all`) | Checks `origin` and `gh`, builds, then publishes `_site/` to the `gh-pages` branch and prints the site URL. |
| `make clean` | Removes `_site/` and the atlas build output. |

The atlas and the user journey are one Astro project in `lokhi-atlas/` that builds two sibling sections. To work on them: `cd lokhi-atlas && npm install && npm run dev`, then open http://localhost:4321/lokhi-atlas/ or http://localhost:4321/user-journey/. `npm test` runs the tests.

## Deploy with `make deploy`

Prerequisites:

- Node 22+, `git`, `rsync`, `python3` (for preview).
- An `origin` remote pointing at GitHub, e.g. `git remote add origin git@github.com:<owner>/<repo>.git`.
- The [GitHub CLI](https://cli.github.com) signed in to the host of `origin`: `gh auth login --hostname github.com`. `gh auth status` must succeed for that host; it can be logged in to other hosts too, but they don't count.
- Push access to the repo.
- Pages set to **Settings → Pages → Source: Deploy from a branch → `gh-pages` / root**. If it isn't, `make deploy` still pushes, then prints the one-line `gh api` command to enable it and warns if Pages is set to "GitHub Actions".

What it does, and what it won't do:

- Everything is built into `_site/`, which is git-ignored, so your working tree stays clean.
- The branch is updated from a temporary `git worktree` in your temp directory. It is removed on success, failure and Ctrl+C. If the build fails or the push is rejected, nothing is left behind.
- It never touches your checked-out branch or index, never force-pushes, and skips the push if nothing changed.
- It deploys your working tree (the commit message notes `+local-changes` if it has uncommitted edits), not necessarily what is on `main`.
- A dry run is available: `DRY_RUN=1 scripts/deploy.sh` after `make build` commits in the temporary worktree and skips the push.

The URL is read from the Pages API when available, otherwise derived from `origin`:
`https://<owner>.github.io/<repo>/`.

> `.github/workflows/deploy.yml` is the alternative (manual-only for now; re-enable its `push` trigger to use it). It needs
> Pages source **GitHub Actions**. Pages can have only one source, so use either that or `make deploy`.
> If you stay with `make deploy`, delete the workflow so it doesn't fail on every push.

### Base path

Nothing hardcodes the repo name. The wiki pages use relative links. The atlas takes its base from
`WIKI_BASE` (default `/`; `make build` sets `/<repo>` from `origin`, override with `make build BASE=/name`) and builds every link
through `lokhi-atlas/src/lib/url.ts`. `scripts/check-links.mjs` fails the build if any internal
link or asset is missing or ignores the base path. Renaming the repo or moving to a custom domain
needs no changes.

## Add a section

Copy a `<a class="card">` block in `index.html`, change the link, label and copy, and create the
page folder (copy `user-classification/index.html` as a starting point; use `../` paths). Keep one bloom
card on the landing page and cycle `glow-rose`, `glow-amber`, `glow-blush` on the others. Quiet
links (external research, docs) go in the rows list under "More to come".
