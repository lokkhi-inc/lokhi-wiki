// Section 2: the year as a story. One idea per full-screen card; charts are plain HTML/CSS so text stays real-size on a phone.
// Look: Lokhi's Hairline Almanac (see styles.css). Body copy is uppercase mono, so every sentence here is kept short on purpose.
(() => {
  "use strict";
  const K = window.K;
  const { h, D, tx, rs, short, dm, dmy, sum, groupBy, catLabel, catEmoji } = K;
  const root = document.getElementById("v-wrapped");
  const pct = (a, b) => Math.round((a / b) * 100);
  const plural = (n, w, many = w + "s") => `${K.num(n)} ${n === 1 ? w : many}`;

  // ---------------------------------------------------------------- numbers
  // Income by who it came from. Children / other groups come from tools/people.json; "Other people" = anyone else who sent more than they got back.
  const bucketOf = t => {
    const family = ["from-family", "borrowed", "abroad"].includes(t.category);
    return t.category === "pension" ? "Pension" : t.group || (t.category === "received" ? "Other people" : family ? "Other family" : t.category === "interest" ? "Bank interest" : "Tax refund & other");
  };
  // What other people (not her children) sent her comes off her spending instead of counting as income: it is people paying her back or chipping in.
  const offsetRows = K.income.filter(t => bucketOf(t) === "Other people");
  // A refund is her own spending coming back, so it comes off the category it was spent in (Flipkart -> online shopping, Google Play -> apps ...).
  const isRefund = t => t.category === "refunds" || /RCRADJ/i.test(t.note);
  const refundRows = K.income.filter(isRefund);
  const spentIn = new Map();
  for (const t of K.spendAll) { const k = t.who.toLowerCase().slice(0, 6); const m = spentIn.get(k) || new Map(); m.set(t.category, (m.get(t.category) || 0) + 1); spentIn.set(k, m); }
  const refundCat = t => /RCRADJ/i.test(t.note) ? "fees" : [...(spentIn.get(t.who.toLowerCase().slice(0, 6)) || new Map([["shops", 1]]))].sort((x, y) => y[1] - x[1])[0][0];
  const income = K.income.filter(t => bucketOf(t) !== "Other people" && !isRefund(t));
  const offset = sum(offsetRows), refunded = sum(refundRows);
  const spend = [...K.spend, ...offsetRows.map(t => ({ ...t, category: "people", dir: "out", flow: "expense", net: -t.net })),
    ...refundRows.map(t => ({ ...t, category: refundCat(t), dir: "out", flow: "expense", net: -t.net }))];
  const sv = K.savings;                                          // deposits: principal vs interest (see tools/parse.py analyse_savings)
  const spendTotal = sum(spend), incomeTotal = sum(income) + sv.interest + sv.old_principal_out;   // a matured FD that wasn't put back is income too (the part that went straight into a new FD isn't)
    const from = D.meta.from, to = D.meta.to;
  const day = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)) / 864e5;
  const nDays = day(to) - day(from) + 1;
  const byCat = [...groupBy(spend, t => t.category)].map(([c, a]) => ({ c, n: a.length, v: sum(a) })).sort((a, b) => b.v - a.v);

  const buckets = (() => {
    const m = new Map();
    const add = (label, v, part, n = 1) => {
      if (v <= 0) return;
      const b = m.get(label) || { label, v: 0, n: 0, parts: new Map() };
      b.v += v; b.n += n; b.parts.set(part, (b.parts.get(part) || 0) + v); m.set(label, b);
    };
    for (const t of income) {
      const label = bucketOf(t);
      add(label, t.net, t.group ? t.party : t.category === "received" ? t.who : catLabel(t.category));
    }
    add("FD interest", sv.interest, "matured FD", sv.events.filter(e => e.interest > 0).length);
    return [...m.values()].sort((a, b) => b.v - a.v);
  })();

  // ---------------------------------------------------------------- building blocks
  const cardsEl = [];
  const GLOWS = ["g-rose", "g-amber", "g-blush"];            // corner glows cycle in document order; the cover is the one bloom card
  const card = (id, label, ...kids) => {
    const glow = id === "cover" ? "g-bloom" : GLOWS[(cardsEl.length - 1) % 3];
    const el = h("section", { class: "card " + glow, id: "c-" + id, "aria-label": label }, h("div", { class: "inner" }, ...kids));
    cardsEl.push(el);
    return el;
  };
  const rv = (d, el) => (el.classList.add("rv"), el.style.setProperty("--d", Math.round(d * 0.35) + "ms"), el);
  const kicker = t => h("p", { class: "kicker" }, t);
  const title = t => h("h2", {}, t);
  const verdict = t => h("p", { class: "verdict" }, t);
  const lede = t => h("p", { class: "lede" }, t);
  const fine = t => h("p", { class: "fine" }, t);
  const counter = (v, fmt = "rs", cls = "hero") => h("p", { class: cls }, h("span", { "data-count": v, "data-fmt": fmt }, K[fmt](v)));
  const tile = (label, value, sub, cls = "") => h("div", { class: "tile " + cls }, h("p", { class: "t-l" }, label), h("p", { class: "t-v" }, value), sub ? h("p", { class: "t-s" }, sub) : null);

  // A ranked bar is Lokhi's Meter: a pill with a 1px ink outline, filled from the left in the item's wash.
  function ranked(items, { cls = "f-exp", fmt = short } = {}) {
    const mx = Math.max(...items.map(i => i.value));
    return h("div", { class: "rank", role: "list" }, items.map(i => K.clickable(
      h("div", { class: "rk", role: "listitem", tabindex: "0", "data-tip": i.tip, "aria-label": `${i.label}: ${i.text ?? fmt(i.value)}. ${i.tip.replace(/\n/g, ", ")}` },
        h("span", { class: "rk-l" }, i.emoji ? h("span", { class: "e", "aria-hidden": "true" }, i.emoji) : null, h("span", {}, i.label, i.sub ? h("small", { class: "rk-sub" }, i.sub) : null)),
        h("span", { class: "rk-bar" + (i.segs ? " multi" : "") }, ...(i.segs || [{ cls: i.cls ?? cls, v: i.value }]).map(g => h("i", { class: g.cls, style: `--w:${((g.v / mx) * 100).toFixed(2)}%` }))),
        h("span", { class: "rk-v" }, i.text ?? fmt(i.value))), i.label, i.rows)));
  }

  // A Sankey drawn by hand. Sources pour into one box holding her two bank accounts; the spends leave it on the right, and the money put
  // into the deposit stays in the box as its bottom compartment, because it hasn't been spent (yet). A spend can open into a second layer further right
  // (People -> the individuals). Money isn't tagged, so no source is joined to a particular use.
  // Nodes are { label, value, cls, tip, kids? }; sources must add up to sinks + keep, and kids to their parent.
  function sankey({ sources, sinks, keep, aria }) {
    const total = sum(sources, n => n.value), sinkTotal = sum(sinks, n => n.value);
    const wrap = h("div", { class: "sk" });
    const hint = h("p", { class: "swipe", hidden: true, "aria-hidden": "true" }, h("span", {}, "Ungal phero"), h("i", {}, "→"));
    const MIN = 640;                       // the chart is never squeezed below this: on a phone it scrolls sideways instead
    let drawnAt = 0, nudging = false, nudged = false, touched = false;
    wrap.addEventListener("scroll", () => { if (!nudging) hint.hidden = wrap.scrollLeft > 24 || wrap.scrollWidth <= wrap.clientWidth + 1; }, { passive: true });
    for (const ev of ["pointerdown", "touchstart", "wheel"]) wrap.addEventListener(ev, () => { touched = true; }, { passive: true });
    // once, when it comes into view: slide the chart sideways and back twice, so nobody has to guess that it scrolls
    const nudge = () => {
      const room = wrap.scrollWidth - wrap.clientWidth;
      if (nudged || K.reduced || room < 8) return;
      nudged = true; nudging = true;
      const to = Math.min(120, room), t0 = performance.now(), dur = 2000;
      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        if (touched || p >= 1) { nudging = false; if (!touched) wrap.scrollLeft = 0; return; }
        wrap.scrollLeft = to * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - 0.35 * p);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) setTimeout(nudge, 500); }, { threshold: 0.5 }).observe(wrap);

    const draw = () => {
      const view = Math.round(wrap.clientWidth);
      if (!view) return;
      const W = Math.max(MIN, view);
      wrap.classList.toggle("scrolls", view < MIN);
      hint.hidden = view >= MIN || wrap.scrollLeft > 24;
      if (W === drawnAt) return;
      drawnAt = W;
      const LW = 112, RW = 104, NW = 10, HW = 120;
      const G = 30, G2 = 27, HF = 280, TOP = 22;
      const deep = sinks.some(n => n.kids);
      const zone = Math.max(18, (W - LW - NW - HW - NW - RW - (deep ? NW : 0)) / (deep ? 3 : 2));
      const xL = LW, xHub = xL + NW + zone, xHubR = xHub + HW, cx = xHub + HW / 2;
      const x1 = xHubR + zone, x2 = x1 + NW + zone;
      const k = HF / total;
      const kidsH = n => (n.kids ? sum(n.kids, c => c.value) * k + (n.kids.length - 1) * G2 : 0);
      const blockH = n => Math.max(n.value * k, kidsH(n));
      const colH = (a, h_) => a.reduce((s, n) => s + h_(n), 0) + (a.length - 1) * G;
      const srcH = colH(sources, n => n.value * k), snkH = colH(sinks, blockH);
      const body = Math.max(srcH, snkH, HF);
      const H = TOP + body + 14;
      const yS = TOP + (body - srcH) / 2, yT = TOP + (body - snkH) / 2, yH = TOP + (body - HF) / 2;
      const tipOf = n => `${n.label}: ${rs(n.value)} (${pct(n.value, total)}% of ${short(total)})` + (n.tip ? "\n" + n.tip : "");
      const band = (xa, ya, xb, yb, hgt) => {
        const m = (xa + xb) / 2;
        return `M${xa},${ya} C${m},${ya} ${m},${yb} ${xb},${yb} L${xb},${yb + hgt} C${m},${yb + hgt} ${m},${ya + hgt} ${xa},${ya + hgt} Z`;
      };
      const links = [], nodes = [];
      const node = (n, x, y, hgt, labels, w = NW) => K.clickable(K.svg("g", { class: "sk-node", tabindex: "0", role: "img", "data-tip": tipOf(n), "aria-label": `${n.label}: ${rs(n.value)}` },
        K.svg("rect", { class: `sk-box ${n.cls}`, x, y, width: w, height: Math.max(hgt, 1.5), rx: 2 }), ...labels), n.label, n.rows);
      const band_ = (n, d) => K.clickable(K.svg("path", { class: `sk-link ${n.cls}`, "data-tip": tipOf(n), d }), n.label, n.rows);
      const label = (n, x, cy, left, halo, withPct) => [
        K.svg("text", { class: "sk-n" + (halo ? " sk-halo" : ""), x, y: cy - 1, "text-anchor": left ? "end" : "start" }, n.label),
        K.svg("text", { class: "sk-v" + (halo ? " sk-halo" : ""), x, y: cy + 13, "text-anchor": left ? "end" : "start" }, short(n.value) + (withPct ? ` · ${pct(n.value, total)}%` : ""))];

      let y = yS, yh = yH;
      for (const n of sources) {                                   // sources -> the box
        const hgt = n.value * k;
        links.push(band_(n, band(xL + NW, y, xHub, yh, hgt)));
        nodes.push(node(n, xL, y, hgt, label(n, xL - 9, y + hgt / 2, true)));
        y += hgt + G; yh += hgt;
      }
      y = yT; yh = yH;
      for (const n of sinks) {                                     // the box -> spends (and, for a few, -> a second layer)
        const hgt = n.value * k, block = blockH(n), ny = y + (block - hgt) / 2;
        links.push(band_(n, band(xHubR, yh, x1, ny, hgt)));
        nodes.push(node(n, x1, ny, hgt, label(n, x1 + NW + 9, ny + hgt / 2, false, !!n.kids, true)));
        if (n.kids) {
          let ky = y + (block - kidsH(n)) / 2, sy = ny;
          for (const c of n.kids) {
            const ch = c.value * k;
            links.push(band_(c, band(x1 + NW, sy, x2, ky, ch)));
            nodes.push(node(c, x2, ky, ch, label(c, x2 + NW + 9, ky + ch / 2, false, false, true)));
            ky += ch + G2; sy += ch;
          }
        }
        y += block + G; yh += hgt;
      }

      // the box with both accounts; the deposit is its bottom compartment, because it's money that stayed (not spent, yet)
      const depH = keep ? keep.value * k : 0, upper = HF - depH, mid = yH + upper / 2, rx = 10;
      const hubText = [["SBI", "income account", 0.25], ["PNB", "spending account", 0.75]].flatMap(([name, sub, at]) => [
          K.svg("text", { class: "sk-n", x: cx, y: yH + upper * at - 2, "text-anchor": "middle" }, name),
          K.svg("text", { class: "sk-h", x: cx, y: yH + upper * at + 13, "text-anchor": "middle" }, sub)])
        .concat(K.svg("text", { class: "sk-n", x: cx, y: mid + 5, "text-anchor": "middle" }, "+"));
      const hub = K.svg("g", { class: "sk-node", tabindex: "0", role: "img", "data-tip": "SBI (her income account) and PNB (her spending account)", "aria-label": "SBI and PNB accounts" },
        K.svg("rect", { class: "sk-box sk-hub", x: xHub, y: yH, width: HW, height: HF, rx }), ...hubText);
      const dep = keep ? K.clickable(K.svg("g", { class: "sk-node", tabindex: "0", role: "img", "data-tip": tipOf(keep), "aria-label": `${keep.label}: ${rs(keep.value)}` },
        K.svg("rect", { class: `sk-fill ${keep.cls}`, x: xHub, y: yH + upper, width: HW, height: depH, "clip-path": "url(#sk-hubclip)" }),
        K.svg("line", { class: "sk-rule", x1: xHub, x2: xHub + HW, y1: yH + upper, y2: yH + upper }),
        K.svg("text", { class: "sk-n", x: cx, y: yH + upper + depH / 2 + 5, "text-anchor": "middle" }, `${keep.label} · ${short(keep.value)}`)), keep.label, keep.rows) : null;
      const outline = K.svg("g", { class: "sk-node", "aria-hidden": "true", style: "pointer-events:none" }, K.svg("rect", { class: "sk-outline", x: xHub, y: yH, width: HW, height: HF, rx }));
      const defs = K.svg("defs", {},
        K.svg("pattern", { id: "sk-dots", width: 5, height: 5, patternUnits: "userSpaceOnUse" },
          K.svg("rect", { width: 5, height: 5, style: "fill:var(--blush)" }), K.svg("circle", { cx: 2.5, cy: 2.5, r: 0.8, style: "fill:var(--ink)" })),
        K.svg("pattern", { id: "sk-hatch", width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(135)" },
          K.svg("rect", { width: 5, height: 5, style: "fill:var(--paper)" }), K.svg("line", { x1: 0, y1: 0, x2: 0, y2: 5, style: "stroke:var(--ink);stroke-width:1" })));
      defs.append(K.svg("clipPath", { id: "sk-hubclip" }, K.svg("rect", { x: xHub, y: yH, width: HW, height: HF, rx })));
      wrap.replaceChildren(K.svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": aria }, defs, ...links, hub, dep, outline, ...nodes));
    };
    new ResizeObserver(() => requestAnimationFrame(draw)).observe(wrap);   // a frame later, so redrawing can't re-trigger the observer
    return h("div", { class: "skw" }, hint, wrap);
  }

  // A bar chart with a zero line: positive values run right (came in), negative values run left (went out).
  function diverging(items, { neg = "went out", pos = "came in", negCls = "f-exp", posCls = "f-inc" } = {}) {
    const hi = Math.max(0, ...items.map(i => i.value)), lo = Math.max(0, ...items.map(i => -i.value)), range = (hi + lo) || 1;
    const signed = v => (v < 0 ? "−" : "+") + short(Math.abs(v));
    return h("div", {}, h("div", { class: "rank", role: "list" }, items.map(i => K.clickable(
      h("div", { class: "rk", role: "listitem", tabindex: "0", "data-tip": i.tip, "aria-label": `${i.label}: ${signed(i.value)}. ${i.tip.replace(/\n/g, ", ")}` },
        h("span", { class: "rk-l" }, h("span", {}, i.label)),
        h("span", { class: "rk-bar div", style: `--z:${((lo / range) * 100).toFixed(2)}%` }, h("i", { class: i.value < 0 ? `neg ${negCls}` : posCls, style: `--w:${((Math.abs(i.value) / range) * 100).toFixed(2)}%` })),
        h("span", { class: "rk-v" }, signed(i.value))), i.label, i.rows))),
      lo > 0 ? h("p", { class: "axis", "aria-hidden": "true" }, h("span", {}, `← ${neg}`), h("span", {}, `${pos} →`)) : null);
  }

  // ---------------------------------------------------------------- 1 cover (the one bloom card)
  card("cover", "Mom's expenditures 2026",
    rv(0, kicker("Saal da hisaab")),
    rv(80, h("h1", { class: "cover-title" }, "Mom's expenditures ", h("span", { class: "yr" }, "2026"))),
    rv(160, h("div", { class: "dress" }, h("span", { class: "r" }), h("i", { class: "d" }), h("span", { class: "t" }, `${dm(from)} – ${dmy(to)}`), h("i", { class: "d" }), h("span", { class: "r" }))),
    h("div", { class: "cover-foot" },
      rv(260, verdict("Kahaani ghar ghar ki")),
      rv(340, fine(`${K.num(tx.length)} transactions, 2 bank accounts, ${nDays} days`)),
      rv(420, h("p", { class: "hint", "aria-hidden": "true" }, "Scroll ↓"))),
    rv(500, K.doodle("cover")));

  // ---------------------------------------------------------------- 2 the one number
  const pensionIn = (buckets.find(b => b.label === "Pension") || {}).v || 0;
  card("total", "Total spent",
    rv(0, kicker("Gaye kithe? · Total spent")),
    rv(80, counter(spendTotal)),
    rv(160, verdict(`About ${rs(spendTotal / nDays)} a day.`)),
    rv(240, lede(`${plural(K.spend.length, "payment")} since ${dm(from)}.` + (pensionIn ? ` Her pension covered ${pct(pensionIn, spendTotal)}% of it.` : ""))),
    rv(320, h("div", { class: "tiles two" },
      tile("Income", short(incomeTotal), sv.old_principal_out > 1 ? `incl. ${short(sv.old_principal_out)} from an FD that matured` : "", "inc"),
      tile("Expenses", short(spendTotal), offset + refunded > 1 ? `after ${short(offset + refunded)} of refunds and what other people sent her` : "", "exp"))),
    rv(400, K.doodle("total")));

  // ---------------------------------------------------------------- 2b where the money came from and went
  {
    const own = tx.filter(t => t.flow === "own");
    const ownNet = sum(own.filter(t => t.dir === "in"), t => t.amount) - sum(own.filter(t => t.dir === "out"), t => t.amount);
    const diff = incomeTotal - spendTotal;

    const isRide = t => /\b(uber|ola)\b/i.test(t.who);
    const HOME = new Set(["home", "online-shopping", "groceries", "food"]);   // the house, the shopping and the kitchen
    const catOrRide = t => (isRide(t) ? "Rides (Uber, Ola)" : catLabel(t.category));
    const kind = t => (t.category === "gap" ? "gap" : t.trip || t.category === "travel" ? "punjab" : t.category === "cash" ? "cash" : t.category === "people" || t.category === "family-out" ? "people"
      : HOME.has(t.category) || isRide(t) ? "home" : "rest");
    const spendBy = Object.fromEntries(["people", "home", "punjab", "cash", "gap", "rest"].map(k => [k, spend.filter(t => kind(t) === k)]));
    const topOf = (a, labelOf, n = 3) => [...groupBy(a, labelOf)].map(([l, g]) => [l, sum(g)]).sort((x, y) => y[1] - x[1]).slice(0, n).map(([l, v]) => `${l} ${short(v)}`).join(" · ");
    const bk = l => buckets.find(b => b.label === l);
    const bucketParts = b => [...b.parts].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([n, v]) => `${n} ${short(v)}`).join(" · ");
    const otherIn = buckets.filter(b => !["Pension", "Children", "FD interest"].includes(b.label));
    // money that passed through her (AC, sewa): each category is its own grey node when more came in than went out, or the other way round
    const pass = Object.entries(K.passthrough).map(([slug, p]) => ({ p, left: p.funded - p.paid, rows: tx.filter(t => t.category === slug) }));
    const rdRows = tx.filter(t => t.rule === "sbi-rd");
    const fdRows = tx.filter(t => t.rule === "sbi-maturity" || t.rule === "sbi-fd");
    const otherLabels = new Set(otherIn.map(b => b.label));
    const ofParties = names => tx.filter(t => t.party && names.has(t.party));      // both directions, so what the chart nets is visible
    const passUp = sum(pass.filter(x => x.left > 1), x => x.left), passDown = -sum(pass.filter(x => x.left < -1), x => x.left);
    const trip = (D.meta.trips || {}).punjab;
    const acct = Object.values(D.meta.accounts), openBal = sum(acct, a => a.opening), closeBal = sum(acct, a => a.closing);
    const span = (a, b) => (a === b ? dm(a) : `${dm(a)} – ${dm(b)}`);
    const fdIn = sv.interest + sv.old_principal_out;
    const knownIn = incomeTotal + passUp + Math.max(ownNet, 0);
    const knownOut = spendTotal + sv.saved_this_year + passDown + Math.max(-ownNet, 0);
    const plug = knownOut - knownIn;                       // what her bank balances had to cover (or took in): makes both sides equal

    // colours follow the node: Lokhi's blooms plus a peach made by mixing two; "Others" is texture, not colour
    const sources = [
      bk("Pension") && { label: "Pension", rows: tx.filter(t => t.category === "pension"), value: bk("Pension").v, cls: "c-amber", tip: `${bk("Pension").n} monthly credits into SBI` },
      bk("Children") && { label: "Children", rows: tx.filter(t => t.group === "Children"), value: bk("Children").v, cls: "c-peach", tip: bucketParts(bk("Children")) },
      otherIn.length && { label: "Others", rows: K.incomeAll.filter(t => otherLabels.has(bucketOf(t))), value: sum(otherIn, b => b.v), cls: "c-hatch", tip: otherIn.map(b => `${b.label} ${short(b.v)}`).join(" · ") },
      fdIn > 0 && { label: "FD", rows: fdRows, value: fdIn, cls: "c-sprout",
        tip: [sv.interest > 0 ? `${rs(sv.interest)} interest on the FD that matured ${sv.events.filter(e => e.interest > 0).map(e => dm(e.date)).join(", ")} (income)` : "",
          sv.old_principal_out > 0 ? `${rs(sv.old_principal_out)} matured ${sv.events.filter(e => !e.reinvested).map(e => dm(e.date)).join(", ")} and wasn't put back (old savings)` : "",
          sv.rolled_over > 0 ? `The ${short(sv.rolled_over)} that went straight into a new FD isn't counted.` : ""].filter(Boolean).join("\n") },
      plug > 1 && { label: "Bank balance", value: plug, cls: "c-grey",
        tip: `Her SBI + PNB balances fell by this much across the rows we can see (${short(openBal)} → ${short(closeBal)} overall).` },
      ...pass.filter(x => x.left > 1).map(({ p, left, rows }) => ({ label: p.short, rows, value: left, cls: "c-grey",
        tip: `${rs(p.funded)} sent to her for this, ${rs(p.paid)} paid out. The other ${rs(left)} isn't matched to a payment yet (tools/passthrough.json).` })),
      ownNet > 1 && { label: "In transit", value: ownNet, cls: "c-grey", tip: "Own-account transfer whose other half falls in the missing PNB week." },
    ].filter(Boolean);

    // People is one bar that opens into the five she sent the most to; the children are left out of that top five and sit under "Other people"
    const personOf = t => t.party || t.who;
    const ranked5 = [...groupBy(spendBy.people.filter(t => !t.group), personOf)].map(([name, a]) => ({ name, a, v: sum(a) })).sort((x, y) => y.v - x.v).slice(0, 5);
    const named = new Set(ranked5.map(x => x.name));
    const otherPeople = spendBy.people.filter(t => !named.has(personOf(t)));
    const family = otherPeople.filter(t => t.group);
    const kids = [
      ...ranked5.map(x => ({ label: x.name, rows: ofParties(new Set([x.name])), value: x.v, cls: "c-rose", tip: `${plural(x.a.length, "payment")} to ${x.name}` })),
      otherPeople.length && { label: "Other people", rows: ofParties(new Set(otherPeople.map(personOf))), value: sum(otherPeople), cls: "c-blush",
        tip: `${plural(new Set(otherPeople.map(personOf)).size, "person", "people")}, the biggest ${topOf(otherPeople.filter(t => !t.group), personOf, 3)}` + (family.length ? `\nIncludes the children: ${topOf(family, personOf, 3)}` : "") },
    ].filter(Boolean);
    const sinks = [
      spendBy.people.length && { label: "People", rows: ofParties(new Set(spendBy.people.map(personOf))), value: sum(spendBy.people), cls: "c-rose", tip: `${plural(spendBy.people.length, "payment")} to people, biggest first: ${topOf(spendBy.people, personOf, 3)}`, kids },
      spendBy.home.length && { label: "Home expenses", rows: spendBy.home, value: sum(spendBy.home), cls: "c-peach",
        tip: "Online shopping, groceries, food, rides and the house\n" + topOf(spendBy.home, catOrRide, 5) },
      spendBy.punjab.length && { label: "Travel & Punjab", rows: spendBy.punjab, value: sum(spendBy.punjab), cls: "c-accent",
        tip: `What she spent outside the city\nTrains, buses and other travel ${short(sum(spendBy.punjab.filter(t => !t.trip)))}\nCash from ATMs in Punjab ${short(sum(spendBy.punjab.filter(t => t.trip)))}` + (trip ? "\n" + trip.visits.map(v => `${span(v.from, v.to)}: ${rs(v.total)} (${v.towns.join(", ")})`).join("\n") : "") },
      spendBy.cash.length && { label: "Cash withdrawals", short: "Cash", rows: spendBy.cash, value: sum(spendBy.cash), cls: "c-amber", tip: `${plural(spendBy.cash.length, "ATM withdrawal")} outside Punjab` },
      spendBy.gap.length && { label: "Missing week", rows: spendBy.gap, value: sum(spendBy.gap), cls: "c-blush",
        tip: "PNB's export skips 1–8 Jul. The balance shows this much went out, but not on what. A new export of those days would fill it in." },
      spendBy.rest.length && { label: "Others", rows: spendBy.rest, value: sum(spendBy.rest), cls: "c-dots", tip: topOf(spendBy.rest, catOrRide, 5) },
      ...pass.filter(x => x.left < -1).map(({ p, left, rows }) => ({ label: `${p.short} paid`, rows, value: -left, cls: "c-grey", tip: `${rs(p.paid)} paid out for this, but only ${rs(p.funded)} was sent to cover it.` })),
      ownNet < -1 && { label: "In transit", value: -ownNet, cls: "c-grey", tip: "SBI → PNB transfer whose PNB credit falls in the missing PNB week, so it isn't a spend." },
      plug < -1 && { label: "Bank balance", value: -plug, cls: "c-grey", tip: "Money that stayed in her accounts." },
    ].filter(Boolean);
    const keep = sv.saved_this_year > 0 ? { label: "Deposit", rows: rdRows, value: sv.saved_this_year, cls: "c-sprout", tip: `${rs(sv.rd.per)} a month into the recurring deposit. The only new saving this year, and not spent (yet).` } : null;

    card("split", "Where the money came from and went",
      rv(0, kicker("Teen hisse · Income, expenses, savings")),
      rv(80, title(diff < 0 ? `She spent ${short(-diff)} more than came in.` : `She kept ${short(diff)} of what came in.`)),
      rv(160, lede("Money in, then where it went. Tap any bar to see its transactions.")),
      rv(240, sankey({ sources, sinks, keep, aria: "Money in on the left, her SBI and PNB accounts in the middle, where it went on the right, the deposit as the bottom of the middle box" })),
);
  }

  // ---------------------------------------------------------------- 3 income
  {
    const items = buckets.map(b => ({ label: b.label, rows: tx.filter(t => (b.label === "FD interest" ? t.rule === "sbi-maturity" : t.group === b.label || (!t.group && K.isIncome(t) && bucketOf(t) === b.label))), value: b.v, tip: `${b.label}\n${rs(b.v)} · ${pct(b.v, incomeTotal)}% of income` + (b.parts.size > 1 ? "\n" + [...b.parts].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${rs(v)}`).join("\n") + (b.parts.size > 5 ? `\n+ ${b.parts.size - 5} more` : "") : "") }));
    // FD: what matured and wasn't put back (old savings) plus the interest (income), as one bar in two parts
    const matured = sv.events.filter(e => !e.reinvested);
    const fdAt = items.findIndex(i => i.label === "FD interest");
    if (fdAt >= 0 || sv.old_principal_out > 0) {
      if (fdAt >= 0) items.splice(fdAt, 1);
      const fdv = sv.old_principal_out + sv.interest;
      items.push({ label: "FD", sub: "matured + interest", value: fdv, rows: tx.filter(t => t.rule === "sbi-maturity" || t.rule === "sbi-fd"),
        segs: [{ cls: "f-sav", v: sv.old_principal_out }, { cls: "f-inc", v: sv.interest }],
        tip: `FD\n${rs(fdv)}\n` + (sv.old_principal_out > 0 ? `${rs(sv.old_principal_out)} matured ${matured.map(e => dm(e.date)).join(", ")} and wasn't put into a new FD\n` : "") +
          (sv.interest > 0 ? `${rs(sv.interest)} interest (income)` : "") });
      items.sort((x, y) => y.value - x.value);
    }
    const by = l => buckets.find(b => b.label === l);
    const ledeTxt = [by("Pension") && `Pension ${short(by("Pension").v)}, ${pct(by("Pension").v, incomeTotal)}% of it.`,
      by("Children") && `Children ${short(by("Children").v)}.`, by("FD interest") && `Old FD interest ${short(by("FD interest").v)}.`].filter(Boolean).join(" ");
    card("in", "Where the money came from",
      rv(0, kicker("Aaye kithon? · Income")),
      rv(80, title([counter(incomeTotal, "rs", "big").firstChild, " of income."])),
      rv(160, lede(ledeTxt)),
      rv(240, ranked(items, { cls: "f-inc" })),
      rv(300, K.doodle("in")));
  }

  // ---------------------------------------------------------------- 3b people
  // Net per person, both directions together: green = more came in from them, red = more went out to them.
  {
    const byPerson = new Map();
    for (const t of tx) {
      if (!t.party) continue;
      const e = byPerson.get(t.party) || { name: t.party, v: 0, nIn: 0, nOut: 0 };
      e.v += t.dir === "in" ? t.net : -t.net;
      t.dir === "in" ? e.nIn++ : e.nOut++;
      byPerson.set(t.party, e);
    }
    const list = [...byPerson.values()].filter(p => Math.abs(p.v) >= 1).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 12);
    const gave = list.filter(p => p.v > 0)[0], got = list.filter(p => p.v < 0)[0];
    card("people", "People",
      rv(0, kicker("Lena-dena · People")),
      rv(80, title(gave && got ? `${gave.name} gave the most. ${got.name} got the most.` : "Who gave, who got.")),
      rv(160, lede("Green: they gave her. Red: she gave them. Tap a name to see the payments.")),
      rv(240, diverging(list.map(p => ({ label: p.name, rows: tx.filter(t => t.party === p.name), value: p.v,
        tip: `${p.name}\n${p.v > 0 ? `${rs(p.v)} more came in from them than went out` : `${rs(-p.v)} more went out to them than came back`}\n${plural(p.nOut, "payment")} out, ${p.nIn} in` })),
        { neg: "she gave them", pos: "they gave her", posCls: "f-sav", negCls: "f-exp" })),
      rv(300, K.doodle("people")));
  }

  // ---------------------------------------------------------------- 4 where it went
  {
    const top = byCat.slice(0, 8), rest = byCat.slice(8);
    const items = top.map(x => ({ label: catLabel(x.c), rows: tx.filter(t => t.category === x.c), emoji: catEmoji(x.c), value: x.v, cls: K.fill(x.c), tip: `${catLabel(x.c)}\n${plural(x.n, "payment")} · ${rs(x.v)}\n${pct(x.v, spendTotal)}% of spending` }));
    if (rest.length) items.push({ label: `${rest.length} smaller categories`, rows: tx.filter(t => rest.some(x => x.c === t.category)), value: sum(rest, x => x.v), cls: "fo", tip: rest.map(x => `${catLabel(x.c)} ${rs(x.v)}`).join("\n") });
    const b = byCat[0];
    card("out", "Where the money went",
      rv(0, kicker("Gaye kithe? · Where it went")),
      rv(80, title(`${pct(b.v, spendTotal)}% went to one thing: ${catLabel(b.c).toLowerCase()}.`)),
      rv(160, lede("UPI shows only a name, so payments to people can't be told apart. Net of anything that came back.")),
      rv(240, ranked(items)),
      rv(300, K.doodle("out")));
  }

  // ---------------------------------------------------------------- 5 month by month
  {
    const order = [...K.topCats, "other"];
    const months = Array.from({ length: 12 }, () => ({ total: 0, by: {} }));
    for (const t of spend) {
      const m = months[+t.date.slice(5, 7) - 1], k = K.topCats.includes(t.category) ? t.category : "other";
      m.total += t.net; m.by[k] = (m.by[k] || 0) + t.net;
    }
    const live = months.filter((m, i) => m.total && i <= +to.slice(5, 7) - 1);
    const peak = months.indexOf(live.reduce((a, b) => (b.total > a.total ? b : a)));
    const rawMax = Math.max(...months.map(m => m.total));
    const step = [1e4, 2e4, 25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6].find(s => rawMax / s <= 5);
    const topV = Math.ceil(rawMax / step) * step;
    const NOTES = { 8: "Birthday aa gaya oye!" };   // a month with a reason
    const label = k => (k === "other" ? "Everything else" : catLabel(k));
    const fillOf = k => (k === "other" ? "fo" : K.fill(k));

    const plot = h("div", { class: "mc-plot" });
    for (let v = 0; v <= topV; v += step) plot.append(h("div", { class: "gl" + (v ? "" : " ax"), style: `bottom:${(v / topV) * 100}%` }, h("span", { class: "tk" }, v ? short(v) : "0")));
    const cols = h("div", { class: "mc-cols" });
    months.forEach((m, i) => {
      const segs = order.filter(k => m.by[k]).map(k => h("i", { class: "seg " + fillOf(k), style: `--v:${m.by[k]}` }));
      const tipTxt = `${K.MONTH[i]}${i === 8 ? " · birthday aa gaya oye" : ""}\nTotal ${rs(m.total)}\n` + order.filter(k => m.by[k]).map(k => `${label(k)} ${rs(m.by[k])}`).join("\n");
      cols.append(K.clickable(h("div", { class: "mc-col", tabindex: "0", "data-tip": tipTxt, "aria-label": `${K.MONTH[i]}: ${rs(m.total)}` },
        m.total ? h("div", { class: "bar", style: `--h:${(m.total / topV) * 100}` }, segs) : null,
        i === peak ? h("span", { class: "pv", style: `--h:${(m.total / topV) * 100}` }, short(m.total)) : null),
        `${K.MONTH[i]} spending`, spend.filter(t => +t.date.slice(5, 7) === i + 1)));
    });
    plot.append(cols);
    const xs = h("div", { class: "mc-x", "aria-hidden": "true" }, K.MON.map(m => h("span", {}, h("span", { class: "m3" }, m), h("span", { class: "m1" }, m[0]))));
    const legend = h("ul", { class: "legend" }, order.map(k => h("li", {}, h("i", { class: fillOf(k) }), label(k))));
    card("months", "Month by month",
      rv(0, kicker("Mahine da hisaab · Month by month")),
      rv(80, title(`${K.MONTH[peak]} was the heavy one: ${short(months[peak].total)}.`)),
      NOTES[peak] ? rv(120, verdict(NOTES[peak])) : "",
      rv(160, h("div", { class: "mchart" }, plot, xs, legend)),
      rv(240, K.doodle("months")));
  }

  // ---------------------------------------------------------------- 6 favourite shops
  {
    const SHOPPY = new Set(["online-shopping", "groceries", "food", "clothes", "bills", "travel", "learning", "apps", "astro", "health"]);   // the house (maintenance, society) is house expenses, not a shop
    const shops = [...groupBy(spend.filter(t => SHOPPY.has(t.category) && t.conf !== "guess" && !/^bill pay/i.test(t.who)), t => t.who)]
      .map(([who, a]) => ({ who, n: a.length, v: sum(a), c: a[0].category, rows: tx.filter(t => t.who === who && t.flow === "expense") })).sort((a, b) => b.v - a.v);
    const first = shops[0], rest = shops.slice(1, 7);
    card("shops", "Favourite shops",
      rv(0, kicker("Favourite dukaan · Most spent")),
      rv(80, K.clickable(h("p", { class: "hero mid", "data-tip": `${first.who}\n${plural(first.n, "payment")} · ${rs(first.v)}` }, h("span", { "data-count": first.v, "data-fmt": "rs" }, K.rs(first.v)), h("span", { class: "unit" }, " at ", first.who)), first.who, first.rows)),
      rv(160, verdict(`${pct(first.v, spendTotal)}% of everything she spent.`)),
      rv(220, lede(`${plural(first.n, "payment")}, one every ${(nDays / first.n).toFixed(1)} days.`)),
      rv(300, ranked(rest.map(x => ({ label: x.who, rows: x.rows, emoji: catEmoji(x.c), value: x.v, text: short(x.v), tip: `${x.who}\n${plural(x.n, "payment")} · ${rs(x.v)}` })), { cls: "f1" })),
      rv(380, K.doodle("shops")));
  }

  // ---------------------------------------------------------------- 8 cash
  {
    const cash = spend.filter(t => t.category === "cash");
    // the bank prints the same ATM a few ways ("Beverly Park Mira Rd Than", "Mira Road East Naya Than"): one place per town or ATM
    const SPOTS = [[/mira|beverly|ramdev/i, "Mira Road"], [/^patara/i, "Patara"], [/^punjab sind/i, "Punjab & Sind Bank, Kapurthala"], [/^rama mandi/i, "Rama Mandi, Hoshiarpur Rd"]];
    const spot = t => (SPOTS.find(([re]) => re.test(t.who)) || [, t.who])[1];
    const places = [...groupBy(cash, spot)].map(([w, a]) => ({ w, n: a.length, v: sum(a), rows: a })).sort((a, b) => b.v - a.v);
    const big = [...groupBy(cash, t => t.date)].map(([d, a]) => [d, sum(a)]).sort((a, b) => b[1] - a[1])[0];
    card("cash", "Cash",
      rv(0, kicker("Cash di gal · ATMs")),
      rv(80, counter(sum(cash), "rs", "hero")),
      rv(160, verdict("Cash leaves no trail.")),
      rv(220, lede(`${plural(cash.length, "withdrawal")} from ${plural(places.length, "place")}, ${pct(sum(cash), spendTotal)}% of spending. What happens after the ATM is invisible.`)),
      rv(300, ranked(places.slice(0, 6).map(p => ({ label: p.w, rows: p.rows, value: p.v, tip: `${p.w}\n${plural(p.n, "withdrawal")} · ${rs(p.v)}` })), { cls: K.fill("cash") })),
      big ? rv(340, fine(`Biggest cash day: ${dmy(big[0])}, ${rs(big[1])}.`)) : "",
      rv(380, K.doodle("cash")));
  }

  // ---------------------------------------------------------------- 9 savings
  // This year's saving, as two columns on one baseline: what came out of the old FDs and was spent, against what went into the RD.
  {
    const rd = tx.filter(t => t.rule === "sbi-rd");
    const rdMonths = new Set(rd.map(t => +t.date.slice(5, 7)));
    // out of the FDs and spent: a matured FD that wasn't put back, or the part of one that wasn't (interest, plus a bit of principal)
    const out = [...sv.events].sort((a, b) => a.date.localeCompare(b.date)).map(e => e.reinvested
      ? { t: `${dm(e.date)} FD`, sub: "interest + a bit of principal", v: e.interest, cls: "f-blush", rows: tx.filter(t => t.id === e.id || t.id === e.reinvested.id) }
      : { t: `${dm(e.date)} FD`, sub: "matured, not put back", v: e.amount, cls: "f-exp", rows: tx.filter(t => t.id === e.id) });
    const outTotal = sum(out, x => x.v), inTotal = sv.saved_this_year, net = inTotal - outTotal, max = Math.max(outTotal, inTotal);
    const seg = (s, v) => K.clickable(h("i", { class: "seg " + s.cls, style: `flex:${v} 1 0`, "data-tip": s.tip || null, tabindex: s.rows ? "0" : null }, s.t ? h("b", {}, s.t) : null, s.sub ? h("small", {}, s.sub) : null, h("em", {}, short(v))), s.t || "Savings", s.rows);
    // the shorter column carries a dashed line at the taller one's height and an arrow down to its own top: that drop is the fall in savings
    const col = (name, total, segs, drop) => h("div", { class: "sv-col", style: `--h:${(total / max * 100).toFixed(2)}%` },
      h("div", { class: "sv-body" },
        drop ? h("div", { class: "sv-ref", "aria-hidden": "true" }) : null,
        h("div", { class: "sv-stack" }, h("span", { class: "sv-v" }, short(total)), ...segs),
        drop ? h("div", { class: "sv-drop", "aria-hidden": "true" }, h("span", { class: "sv-ar" }), h("b", {}, `−${short(drop)}`)) : null),
      h("span", { class: "sv-l" }, name));
    const outCol = col("Taken out of her FDs", outTotal, out.map(x => seg({ ...x, tip: `${x.t}: ${rs(x.v)} taken out and spent` }, x.v)));
    const inCol = col("Put into the RD", inTotal, [seg({ cls: "f-sav", rows: rd, t: "RD", sub: `${sv.rd.n} × ${rs(sv.rd.per)}`, tip: `${rs(inTotal)} into the RD, ${rdMonths.size} of ${+to.slice(5, 7)} months` }, inTotal)], net < 0 ? -net : 0);
    const back100 = Math.round((inTotal / outTotal) * 100), breakEven = outTotal / (sv.rd.n || 12);
    card("save", "Savings",
      rv(0, kicker("Bachat · Savings")),
      rv(80, title(net < 0 ? `Savings fell ${short(-net)} this year.` : `${short(net)} saved this year.`)),
      rv(160, verdict(net < 0 ? "More came out than went in." : "More went in than came out.")),
      rv(240, h("div", { class: "sv-plot", role: "img", "aria-label": `Taken out of her FDs ${rs(outTotal)}, put into the RD ${rs(inTotal)}, so savings ${net < 0 ? "fell" : "rose"} by ${rs(Math.abs(net))}` }, outCol, inCol)),
      rv(300, fine(`For every ₹100 taken out of her FDs, ₹${back100} went back in.` +
        (net < 0 ? ` To break even, the RD would have needed ${short(breakEven)} a month instead of ${short(sv.rd.per)}.` : ""))),
      rv(360, K.doodle("save")));
  }

  // ---------------------------------------------------------------- shell: plain stacked cards, the page scrolls
  const story = h("div", { class: "story", tabindex: "-1" }, cardsEl);
  root.append(story);

  // Reveal each card the first time it comes into view (count-ups start then).
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting || e.target.classList.contains("on")) continue;
      e.target.classList.add("on");
      e.target.querySelectorAll("[data-count]").forEach(K.countUp);
    }
  }, { threshold: 0.15 });
  cardsEl.forEach(c => io.observe(c));

  window.K.focusStory = () => {};
  window.K.goCard = id => document.getElementById("c-" + id)?.scrollIntoView({ behavior: "instant", block: "start" });
})();
