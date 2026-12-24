# lokhi-atlas

This one Astro project builds two sibling sections of the Lokhi wiki: the atlas (`src/pages/lokhi-atlas/`, served at `/lokhi-atlas/`)
and the user journey (`src/pages/user-journey/`, served at `/user-journey/`). `src/lib/url.ts` has `url()` for atlas paths and `site()` for
wiki-level paths; both honour the base path (`WIKI_BASE`).

Internal static site for Lokhi (our personal finance app). The home page is the loop diagram
(`atlas-loop.html`): problems, models, solution space, implementation, output, and the feedback that
flows back. Each block will get sub pages. Problem cards (the content model below) are kept and
validated, but no page renders them yet; the board, card and MVP pages were removed (still in git history).
Astro + TypeScript, Markdown with YAML frontmatter, zod-validated, no database, no auth.

## Commands

- `npm run dev` — dev server at http://localhost:4321 (the atlas is at `/lokhi-atlas/`, the user journey at `/user-journey/`)
- `npm run check` — validates every card, then type-checks. Must pass before committing.
- `npm test` — tests for the validation rules and for the home page build
- `npm run build` — check, then static build into `dist/`
- `npm run new:problem -- <slug> [--category <id>]` — scaffold a card from `templates/problem.md`

## User problem statements

`src/content/statements.yaml` holds the founders' list of first-person statements (verbatim, in their voice) and
`src/content/statement-categories.yaml` the 10 categories (`order` sets display order). Pages: `/problems-we-see`
(block 01 with User problem statements beneath it) and `/problems-we-see/user-problem-statements` (a filterable grid of every
statement; hovering or focusing a card opens a panel with its categories, status and six questions, per the design handoff).

- To add a statement: append to `statements.yaml` with a unique id (`<category>-<n>`) and `categories: [<id>]`
  (first category is the primary group). Keep the user's wording; start with "I". `npm run check` warns when it doesn't.
- The six labels (`comb`, `avoidance`, `nudges`, `models`, `paths_out`, `behavior_change`) are empty until someone
  does the analysis. Empty renders "Not yet analyzed". Never fill a label without a basis; do not guess COM-B components.
  `comb` takes only: physical-capability, psychological-capability, physical-opportunity, social-opportunity,
  reflective-motivation, automatic-motivation.
- Two statements currently do not start with "I" (`managing-cash-flow-3`, `staying-on-top-1`); kept as written.
- Sub pages use `src/layouts/Hairline.astro`, `HairBox.astro` and `src/styles/hairline.css` (same six tokens as the diagram).
  Visual rule for sub pages: only the first and last stages (01 and 05) use the shaded, wobbly terminal box (`terminal`);
  every other block uses the plain hairline box of stages 02-04. A block with no process flow of its own is joined to its
  parent by a plain line (`conn plain`) with no arrows and no entry or exit lines (`stubs={false}`).
  When a page exists for a stage, put its path in the matching slot of `links` in `src/pages/index.astro`.

## Models page

`/models` (stage 02) opens with a radial hairline graph (`src/components/ModelGraph.astro`) in the style of the reference: a solid
centre square, four nodes (behavior change, archetypal, cashflow data, financial health models) and faint secondary labels
(COM-B, Behavior Change Wheel). Only nodes with a page get a `href`; today that is behavior change models, which
links to the COM-B section. Add a link by giving the node an `href` in `src/pages/models/index.astro`. Then the meta level (what we model: financial health as part of public health,
the app's role in attitude and behavior change; what modeling is for: explain, frame, prescribe) and the COM-B model
with its citation. Founders' statements carry a "Stated by founders" badge (a position, not a sourced claim); wording
drafted by Claude carries "Draft wording" until the founders sign off. The COM-B text follows The Decision Lab's reference
guide and is badged "Secondary source". Add new models as further sections with their own source and verification badge.

## Content rules (read these first)

1. **Never invent facts or sources.** If you don't have a source, don't write the claim,
   or write it as an argument with `evidence: assumed` and say so.
2. **Every claim needs provenance.** Solutions must cite a `source` id and carry a
   `verification` status. Arguments carry `evidence`; add `source:` when one exists.
   Gaps with free-text evidence must carry `verification`.
3. **Keep unverified things flagged.** Do not upgrade `unverified` → `secondary` → `verified`
   unless you actually read the source. A solution can't be marked more verified than its
   source (the check enforces this).
   - `verified`: read the primary source (vendor/bank page, docs) and it says this.
   - `secondary`: from a third-party article, comparison or coverage.
   - `unverified`: headline only, vendor marketing, forum anecdote, or not read.
4. **Never set `lokhi.decided: true`** without explicit approval from the founder in the
   conversation. Because of this, never set a feature to `mvp: in` on your own either
   (the check rejects `in` while `decided` is false).
5. When Lokhi's position changes, append to `lokhi.history` (date, stands_at, note) and
   update `lokhi.stands_at` to match the latest entry. Don't rewrite old entries.
6. Bump `updated` when you change a card's substance.

## Adding a card

1. `npm run new:problem -- <slug> --category <id>`. The slug becomes the card id and file name.
   Categories live in `src/content/categories.yaml`; add one there if needed.
2. Fill in the frontmatter in `src/content/problems/<slug>.md`. `src/content/problems/setting-aside-money.md`
   is the reference card. In short:
   - `arguments`: the reasons the problem matters. Ids `arg-...`, unique across all cards.
   - `spectrum.levels`: ordered left to right along `axis`. `solutions[].level` indexes into
     it (0-based), or `null` if not yet placed.
   - `spectrum.gaps`: what no existing solution covers.
   - `lokhi.stance`: `solve | integrate | partial | out-of-scope | undecided`. Every stance
     needs a `rationale`; `solve`, `integrate` and `partial` also need `stands_at {from, to}`.
   - `features`: ids `feat-...`, unique across all cards; each must `supports` at least one
     argument id from the same card. `mvp`: `in | candidate | later | no`.
   - `spectrum.gaps` need an `id` (`gap-...`); `open_questions` are objects `{id: q-..., question, owner?, blocks?, status?}`.
     Leave `owner` out until someone is actually assigned; the face shows "Unassigned".
   - `sources`: ids `src-...`, unique within the card.
3. Write the `answers` block (the card face, shown open on the board and at the top of the card page).
   `problem`, `position` and `decision_needed` are 140 characters or fewer, plain language.
   `problem` says what goes wrong, for whom, and when. `position` says what we do and what we don't.
   `claims_lead`, `gap_lead` and `unknown_lead` are ids of an argument, a gap and an open question
   on the same card. `build_lead` lists feature ids whose mvp is `in` or `candidate` (empty is fine and
   renders "Nothing in the MVP yet"). `decision_needed` is required unless `lokhi.decided` is true and no
   open question that `blocks` an mvp `in` feature is still open. Write answers only from what the card
   already says; do not add facts. The stats beside them (evidence counts, solution and gap counts,
   features by mvp, open questions, lead question owner, stale flag after 90 days) are generated in
   `src/lib/face.ts`; never write them by hand. Labels come from `src/lib/vocab.ts`.
4. The Markdown body below the frontmatter is free-form notes, rendered under "Notes".
5. Run `npm run check` and fix every error. Keep `status: draft` until the team reviews it.
6. Commit the card on its own (`git add src/content/problems/<slug>.md`). The problem page
   shows "last changed" from `git log`, so uncommitted cards say "not committed yet".

## What `npm run check` enforces

Schema (`src/lib/schema.ts`): required fields, enums, kebab-case ids, valid URLs, no unknown keys.
Rules (`problemRules` in the same file, plus `src/lib/validate.ts` across cards):
unknown argument/source ids, duplicate ids, features with no supports, solutions without
source or verification, solutions more verified than their source, levels outside the spectrum,
stance without rationale, `mvp: in` while `lokhi.decided` is false, unknown category, `answers` missing or over 140 characters, unresolved lead ids, `build_lead` features that aren't in or candidate, missing `decision_needed` when required, file
name not matching id, argument/feature ids reused across cards. It warns (without failing)
when `lokhi.history` disagrees with `stands_at` or a non-draft card still contains TODO.

The same schema and rules run inside the Astro content config, so `astro build` fails too.

## Layout

- `atlas-loop.html` — the loop diagram, one self-contained file (inline SVG, vanilla JS). All stages, labels,
  links and the Atlas span live in its `CONFIG`. It opens directly in a browser and is also served at `/`.
- `src/pages/index.astro` — returns `atlas-loop.html` as the home page. Add sub pages as new files in `src/pages/`,
  then add the path to the `links` list in `src/pages/index.astro` (stage links default to `#part-1` ... `#part-5`).
- `src/lib/schema.ts` — zod schemas and per-card rules (single source of truth)
- `src/lib/validate.ts` — whole-repo validation and the global id index
- `src/content.config.ts` — Astro collections (`problems`, `categories`)
- `src/content/problems/*.md` — cards; `src/content/categories.yaml` — categories
- `src/pages/problems-we-see/` — the Problems we see page and the statement list; `src/components/HairBox.astro`, `StatementCard.astro`
- `src/components/CardFace.astro`, `Spectrum.astro`, `Chips.astro`, `Badge.astro` and `src/lib/face.ts`, `vocab.ts`, `git.ts` —
  card rendering kept from the removed pages, unused until a page needs them
- `scripts/` — `validate.ts` (check), `new-problem.mjs` (scaffold)

## Planned: journeys

A `journey` type will sequence beats that reference problem and argument ids. To add it:
define `journeySchema` in `src/lib/schema.ts`, add a `journeys` collection
(`src/content/journeys/*.md`) in `src/content.config.ts`, load them in `scripts/validate.ts`,
and resolve each beat's `problem`/`argument` against `buildIndex()` in `src/lib/validate.ts`.
Argument ids are already globally unique for this reason.

## Card face rules (for any page that renders a problem card)

The statements page is the exception: its design deliberately reveals details on hover or focus (content stays in the DOM). For problem cards: no accordions, tabs, tooltips (`title=`), hover-reveal, line-clamp or "read more": every block renders open.
Stats on the face are generated in `src/lib/face.ts`, never hand-written. Labels come from `src/lib/vocab.ts`.

## Style

Calm and readable: serif headings, small monospace labels, sentence case, no emoji.
Colours are tokens in `src/styles/global.css` with light and dark values. Meaning is never
carried by colour alone (badges differ by border style and text).

## User journey pages

`/user-journey/*` (a section of the wiki, not part of the atlas) is the Lokhi user journey: six pages, written as Markdown in `src/content/journey/` and drawn by
`src/pages/user-journey/[...slug].astro`. Nothing here needs a new package.

- **Add or edit a page:** add `src/content/journey/<id>.md` with `title`, `nav`, `summary`, `order` and optional `before` / `after`
  (figure ids from `src/lib/journey/schema.ts`). Figures are drawn above (`before`) or below (`after`) the text.
- **Facts live in typed data, not prose:** the four voices (`stages.ts`), four horizons (`horizons.ts`), the 20 guided-plan steps
  (`steps.ts`) and the data contract (`types.ts`) feed the diagrams and tables. Change the data and every figure follows.
  `types.ts`, `migrate.ts` and `gap.ts` are printed on the pages as they are.
- **Links in Markdown are relative** (`../voice/`, `../../../visualization-capabilities/`): the base path can never break them. Astro 7's
  Markdown plugins need an extra package, so there is no link-rewriting plugin. `make build` checks every link.
- **The simulator** (`components/journey/Simulator.astro`) is rendered at build time from `lib/journey/sim.ts` and made interactive by a
  small script that wakes when it scrolls into view. No UI framework is installed, so `client:visible` is not available.
- **Voice:** calm and non-judgmental everywhere, including tables and schemas. `tests/journey.test.ts` lints the pages for blame words.
