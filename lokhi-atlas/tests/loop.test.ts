// Builds the site and checks the home diagram and the Problems we see pages.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

let home = '', pws = '', ups = '', models = '';
const statements = parse(readFileSync('src/content/statements.yaml', 'utf8'));
const categories = parse(readFileSync('src/content/statement-categories.yaml', 'utf8'));
const text = (html: string) =>
  html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

before(() => {
  execFileSync('npx', ['astro', 'build'], { env: { ...process.env, ATLAS_NOW: '2026-10-30' }, stdio: 'pipe' });
  home = readFileSync('dist/lokhi-atlas/index.html', 'utf8');
  pws = readFileSync('dist/lokhi-atlas/problems-we-see/index.html', 'utf8');
  ups = readFileSync('dist/lokhi-atlas/problems-we-see/user-problem-statements/index.html', 'utf8');
  models = readFileSync('dist/lokhi-atlas/models/index.html', 'utf8');
});

test('home page is the loop diagram, and stage 01 links to Problems we see', () => {
  assert.ok(home.includes('id="loop"'));
  for (const title of ['PROBLEMS WE SEE', 'MODELS', 'SOLUTION SPACE', 'IMPLEMENTATION', 'OUTPUT', 'FEEDBACK GATHERING']) {
    assert.ok(home.includes(title), `missing ${title}`);
  }
  assert.ok(home.includes('window.ATLAS_LOOP_LINKS = ["/lokhi-atlas/problems-we-see","/lokhi-atlas/models","/lokhi-atlas/solution-space",null,null]'));
  assert.ok(!home.includes('<!--atlas-links-->'));
});

test('the removed pages stay removed', () => {
  for (const path of ['dist/lokhi-atlas/mvp', 'dist/lokhi-atlas/problems', 'dist/lokhi-atlas/loop.html']) assert.ok(!existsSync(path), `${path} still built`);
});

test('Problems we see shows block 01 over User problem statements, linked, with the count generated', () => {
  const t = text(pws);
  assert.ok(t.includes('PROBLEMS WE SEE') && t.includes('USER PROBLEM STATEMENTS'));
  assert.ok(t.includes(`${statements.length} STATEMENTS IN ${categories.length} CATEGORIES`));
  assert.ok(pws.includes('href="/lokhi-atlas/problems-we-see/user-problem-statements"'));
  assert.ok(t.indexOf('PROBLEMS WE SEE') < t.indexOf('USER PROBLEM STATEMENTS'));
});

test('only block 01 is a shaded terminal; the child is a plain box joined by a line with no arrows or flow lines', () => {
  assert.equal((pws.match(/class="[^"]*\bhbox\b[^"]*\bterminal\b/g) ?? []).length, 1, 'exactly one shaded block');
  assert.equal((pws.match(/class="[^"]*\bstub in\b/g) ?? []).length, 1, 'only 01 has an entry line');
  assert.equal((pws.match(/class="[^"]*\bstub out\b/g) ?? []).length, 1, 'only 01 has an exit line');
  assert.equal((pws.match(/class="[^"]*\bconn plain\b/g) ?? []).length, 1);
  assert.equal((pws.match(/class="[^"]*\bconn\b(?! plain)/g) ?? []).length, 0, 'no arrowed connectors');
});

test('statements page renders every statement verbatim, tagged, with the six questions in the page for keyboard and screen readers', () => {
  const t = text(ups);
  for (const s of statements) assert.ok(t.includes(s.text), `missing: ${s.text}`);
  assert.equal((ups.match(/data-statement=/g) ?? []).length, statements.length);
  // Grid order follows the founders' list: category order, then the order within each category.
  const orderOf: Record<string, number> = Object.fromEntries(categories.map((c: any) => [c.id, c.order]));
  const expected = [...statements]
    .sort((a: any, b: any) => orderOf[a.categories[0]] - orderOf[b.categories[0]] || a.id.localeCompare(b.id, undefined, { numeric: true }))
    .map((s: any) => s.id);
  assert.deepEqual([...ups.matchAll(/data-statement="([^"]+)"/g)].map((m) => m[1]), expected);
  const known = new Set(categories.map((c: any) => c.id));
  for (const m of ups.matchAll(/data-cats="([^"]+)"/g)) for (const c of m[1].split(' ')) assert.ok(known.has(c), `unknown category ${c}`);
  const items = ups.match(/<li class="[^"]*\bitem\b[^>]*>[\s\S]*?<\/li>/g) ?? [];
  assert.equal(items.length, statements.length);
  for (const item of items) {
    const it = text(item);
    for (const q of ['Which COM-B components describe it?', 'Is avoidance a factor, and why?', 'What nudges does COM-B prescribe?',
      'Which models speak to it?', 'What paths do we see out of it?', 'What behavior change do we support?']) {
      assert.ok(it.includes(q), `panel missing "${q}"`);
    }
    assert.ok(it.includes('Not yet analyzed'));
  }
});

test('filter bar: All, the five most used categories, and the rest under More; the script is shipped', () => {
  assert.ok(ups.includes('data-filter-root') && ups.includes('data-bar'));
  assert.ok(ups.includes(`All · ${statements.length}`));
  const direct = [...ups.matchAll(/<button[^>]*class="[^"]*\bchip\b[^"]*"[^>]*data-cat="([^"]+)"/g)].map((m) => m[1]);
  const inMenu = [...ups.matchAll(/<button[^>]*class="[^"]*\brow\b[^"]*"[^>]*data-cat="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(direct.length, 5);
  assert.equal(inMenu.length, categories.length - 5);
  assert.deepEqual([...direct, ...inMenu].sort(), categories.map((c: any) => c.id).sort());
  assert.ok(ups.includes('<script type="module"'), 'filter script missing');
});

test('Problems we see page has nothing collapsed, tabbed, truncated or titled', () => {
  for (const html of [pws]) {
    for (const bad of ['<details', '<summary', 'aria-expanded', 'role="tab', 'line-clamp', 'read more', 'Read more', ' title="']) {
      assert.ok(!html.includes(bad), `page contains ${bad}`);
    }
  }
});

test('Models page: meta level, objectives and COM-B, with the source cited and flagged secondary', () => {
  const t = text(models);
  assert.ok(t.includes('We think financial health is a fundamental part of public health.'));
  assert.ok(t.includes('support attitude and behavior change toward the betterment of financial health'));
  for (const x of ['Explain', 'Frame', 'Prescribe']) assert.ok(t.includes(x), x);
  for (const x of ['Capability', 'Opportunity', 'Motivation', 'Behavior', 'Psychological capability', 'Physical capability', 'Physical opportunity',
    'Social opportunity', 'Reflective motivation', 'Automatic motivation']) assert.ok(t.includes(x), x);
  assert.ok(models.includes('href="https://thedecisionlab.com/reference-guide/organizational-behavior/the-com-b-model-for-behavior-change"'));
  assert.ok(t.includes('Secondary source'));
  assert.ok(t.includes('Stated by founders'), 'founders\' statements are flagged as stated, not sourced');
  assert.ok(t.includes('Draft wording'), 'drafted wording is flagged');
});

test('Models page has nothing collapsed or hover-revealed', () => {
  for (const bad of ['<details', '<summary', 'aria-expanded', 'role="tab', 'line-clamp', ' title="']) assert.ok(!models.includes(bad), bad);
});

test('Models page opens with the radial graph: four nodes, only the written one linked', () => {
  const graph = models.match(/<figure[^>]*class="[^"]*\bgraph\b[\s\S]*?<\/figure>/)![0];
  for (const label of ['BEHAVIOR CHANGE MODELS', 'ARCHETYPAL MODELS', 'CASHFLOW DATA MODELS', 'FINANCIAL HEALTH MODELS']) {
    assert.ok(graph.toUpperCase().includes(label), label);
  }
  assert.ok(graph.toUpperCase().includes('COM-B') && graph.toUpperCase().includes('BEHAVIOR CHANGE WHEEL'), 'secondary labels');
  // Both layouts exist (wide and phone); each has one solid centre square.
  assert.equal((graph.match(/<svg/g) ?? []).length, 2);
  assert.equal((graph.match(/class="[^"]*\bsq\b/g) ?? []).length, 2);
  // Only behavior change models links anywhere, and its target exists on the page.
  const links = [...graph.matchAll(/<a[^>]*href="([^"]+)"[^>]*aria-label="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual([...new Set(links.map((l) => l.join('|')))], ['#comb|BEHAVIOR CHANGE MODELS']);
  assert.ok(models.includes('id="comb"'));
  assert.ok(models.includes('Behavior change models is written up below'));
});

test('stage 02 on the home diagram opens the Models page', () => {
  assert.ok(home.includes('"/lokhi-atlas/models"'));
});

test('Models links to Provisioning; Solution space links down to Pre-existing solutions and Provisioning', () => {
  assert.ok(models.includes('href="/lokhi-atlas/models/provisioning"'));
  const read = (p: string) => readFileSync(p, 'utf8');
  assert.ok(text(read('dist/lokhi-atlas/models/provisioning/index.html')).includes('Provisioning: the treasury department'));
  assert.ok(read('dist/lokhi-atlas/solution-space/index.html').includes('href="/lokhi-atlas/solution-space/pre-existing-solutions"'));
  assert.ok(read('dist/lokhi-atlas/solution-space/pre-existing-solutions/index.html').includes('href="/lokhi-atlas/solution-space/pre-existing-solutions/provisioning"'));
});

test('Provisioning solutions: every service shows its own images, and no page mentions screenshots or verification', () => {
  const html = readFileSync('dist/lokhi-atlas/solution-space/pre-existing-solutions/provisioning/index.html', 'utf8');
  const t = text(html);
  for (const name of ['Docomo SMTB Net Bank', 'MATSUI Bank', 'Mitsui Sumitomo Trust NEOBANK', 'GMO Aozora Net Bank', "Everyone's Bank", 'Goodbudget', 'Monzo', 'Starling Bank', 'Revolut']) {
    assert.ok(t.includes(name), `missing ${name}`);
  }
  const imgs = ['docomo-smtb-purpose-accounts', 'minna-no-ginko-boxes', 'gmo-aozora-app-home', 'goodbudget-envelopes', 'goodbudget-save-big-expenses',
    'monzo-savings-pots', 'monzo-savings-goal', 'starling-spaces', 'starling-bills-space', 'revolut-savings', 'revolut-automations'];
  for (const img of imgs) {
    assert.ok(html.includes(`src="/lokhi-atlas/solutions/${img}.png"`), `page does not show ${img}`);
    assert.ok(existsSync(`dist/lokhi-atlas/solutions/${img}.png`), `${img}.png not shipped`);
  }
  assert.equal((html.match(/<img [^>]*alt="[^"]{20,}"/g) ?? []).length, imgs.length, 'every image has descriptive alt text');
  for (const page of ['dist/lokhi-atlas/models/provisioning/index.html', 'dist/lokhi-atlas/solution-space/index.html', 'dist/lokhi-atlas/solution-space/pre-existing-solutions/index.html', 'dist/lokhi-atlas/solution-space/pre-existing-solutions/provisioning/index.html']) {
    const h = readFileSync(page, 'utf8');
    assert.ok(!/screenshot/i.test(h), `${page} mentions screenshots`);
    assert.ok(!/unverified|checked at the source/i.test(h), `${page} carries a verification pointer`);
  }
});

// ---- User journey (built output) ------------------------------------------------------------------------------------

import { readdirSync } from 'node:fs';
const read = (p: string) => readFileSync(p, 'utf8');
const journeyPages = ['', 'journey', 'voice', 'seams', 'data-contract', 'simulator'];
const jpage = (slug: string) => read(`dist/user-journey/${slug ? slug + '/' : ''}index.html`);

test('user journey: six static pages, each with its figures', () => {
  for (const slug of journeyPages) assert.ok(existsSync(`dist/user-journey/${slug ? slug + '/' : ''}index.html`), `missing /user-journey/${slug}`);
  assert.ok(jpage('').includes('id="fig-loop"'));
  assert.ok(jpage('journey').includes('id="fig-swimlane"'));
  assert.ok(jpage('voice').includes('id="fig-softux"') && jpage('voice').includes('Go inwards') && jpage('voice').includes('Psychological Capability'));
  assert.ok(jpage('seams').includes('id="fig-seams"'));
  const dc = jpage('data-contract');
  assert.ok(dc.includes('interface HomeToDreamLab') && dc.includes('migrateDreamLabState'), 'schemas are printed from the source files');
  assert.equal((dc.match(/<th scope="row">\d+<\/th>/g) ?? []).length, 20, 'all 20 guided-plan steps');
});

test('user journey: lives at /user-journey/, a sibling of the atlas, and every link carries the base path', () => {
  for (const slug of journeyPages) {
    const html = jpage(slug);
    for (const m of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
      const u = m[1];
      if (u.startsWith('//')) continue;
      // Under the base path (the default here is the root): the wiki home and logo, this section, its assets, or the atlas.
      assert.ok(u === '/' || u === '/logo/lokhi-mark.png' || /^\/(user-journey|lokhi-atlas|_astro)(\/|$)/.test(u), `/user-journey/${slug}: ${u}`);
    }
    assert.ok(html.includes('rel="icon"') && html.includes('og:title'), 'favicon and og tags');
  }
});

test('user journey: static all the way, with the simulator rendered before any script runs', () => {
  const sim = jpage('simulator');
  assert.ok(sim.includes('data-sim') && sim.includes('id="fig-sim"'));
  assert.ok(sim.includes('Saving ¥255,556/month closes this gap, and you already have ¥430,000 surplus.'), 'default state is server-rendered');
  assert.ok(!/<astro-island|\sclient="/.test(sim), 'no hydration runtime is needed');
  const js = readdirSync('dist/_astro').filter((f) => f.endsWith('.js')).map((f) => read(`dist/_astro/${f}`)).join('\n');
  const inline = [...sim.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  assert.ok((js + inline).includes('lokhi_journey_sim_v1') && (js + inline).includes('IntersectionObserver'), 'the island is shipped, and wakes when visible');
});

test('user journey: the simulator keeps to its own storage key and guards storage', () => {
  const js = readdirSync('dist/_astro').filter((f) => f.endsWith('.js')).map((f) => read(`dist/_astro/${f}`)).join('\n') + jpage('simulator');
  assert.ok(!js.includes('lokhi_dreamlab_state"') || !/localStorage\.(set|remove)Item\(["']lokhi_dreamlab_state/.test(js), 'never writes the app\'s keys');
  assert.ok(/try\s*\{[^}]*localStorage/.test(js) || js.includes('catch'), 'storage access is guarded');
});

test('user journey: no page carries a dark code theme', () => {
  for (const slug of journeyPages) {
    const html = jpage(slug);
    assert.ok(!/astro-code|#24292e|#e1e4e8|background-color:\s*#[0-9a-f]{3,6}/i.test(html.replace(/<style[\s\S]*?<\/style>/g, '')), `/user-journey/${slug} has an inline dark code theme`);
  }
});
