// Shared helpers + the numbers both sections lean on. Plain script, no build step: window.K is the namespace.
(() => {
  "use strict";
  const D = window.MUMMY;
  const K = (window.K = { D, tx: D.transactions, cats: D.categories });

  // ---------- formatting (Indian digit grouping: 12,34,567)
  const nf = new Intl.NumberFormat("en-IN");
  const trim = s => (s.includes(".") ? s.replace(/\.?0+$/, "") : s);
  K.num = n => nf.format(Math.round(n));
  K.rs = n => "₹" + nf.format(Math.round(n));
  K.rs2 = n => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  K.short = n => {
    const a = Math.abs(n);
    if (a >= 1e7) return "₹" + trim((n / 1e7).toFixed(2)) + "Cr";
    if (a >= 1e5) return "₹" + trim((n / 1e5).toFixed(2)) + "L";
    if (a >= 1e3) return "₹" + trim((n / 1e3).toFixed(1)) + "K";
    return "₹" + Math.round(n);
  };
  K.MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  K.MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  K.dm = iso => `${+iso.slice(8)} ${K.MON[+iso.slice(5, 7) - 1]}`;
  K.dmy = iso => `${K.dm(iso)} ${iso.slice(0, 4)}`;
  K.dow = iso => new Date(iso + "T12:00:00").getDay();   // 0 = Sunday
  K.WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  // ---------- tiny DOM helpers
  K.h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  };
  K.svg = (tag, props, ...kids) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) e.setAttribute(k, v);
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  };

  // ---------- tooltip: any element with data-tip. Enhances only; every value is also in a table view.
  const tip = document.getElementById("tip");
  const place = (x, y) => {
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + "px";
    tip.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, y + 16)) + "px";
  };
  const show = (el, x, y) => { tip.textContent = el.dataset.tip; tip.hidden = false; place(x, y); };
  const hide = () => { tip.hidden = true; };
  document.addEventListener("pointerover", e => {
    const el = e.target.closest?.("[data-tip]");
    if (el && e.pointerType === "mouse") show(el, e.clientX, e.clientY);
  });
  document.addEventListener("pointermove", e => { if (!tip.hidden && e.pointerType === "mouse") place(e.clientX, e.clientY); });
  document.addEventListener("pointerout", e => { if (e.pointerType === "mouse" && e.target.closest?.("[data-tip]")) hide(); });
  document.addEventListener("focusin", e => {
    const el = e.target.closest?.("[data-tip]");
    if (el) { const r = el.getBoundingClientRect(); show(el, r.left + r.width / 2, r.top); }
  });
  document.addEventListener("focusout", hide);
  document.addEventListener("click", e => {          // touch: tap to show, tap anywhere else to hide
    const el = e.target.closest?.("[data-tip]");
    if (el && matchMedia("(hover: none)").matches) show(el, e.clientX, e.clientY); else hide();
  });
  document.addEventListener("scroll", hide, true);

  // ---------- drill-down: any chart element can open the raw table showing exactly the transactions behind it
  K.drill = (label, rows) => {
    K.rawShow?.(label, rows);
    location.hash = "#raw";
    requestAnimationFrame(() => requestAnimationFrame(() => K.rawScroll?.()));
  };
  K.clickable = (el, label, rows) => {
    if (!rows || !rows.length) return el;
    el.classList.add("go");
    const tip = el.getAttribute("data-tip");
    if (tip != null) el.setAttribute("data-tip", tip + `\nSee the ${rows.length === 1 ? "transaction" : K.num(rows.length) + " transactions"} →`);
    el.addEventListener("click", () => K.drill(label, rows));
    el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); K.drill(label, rows); } });
    return el;
  };

  // ---------- the slices of data everything else reuses
  K.isSpend = t => t.flow === "expense" && t.dir === "out";
  K.isIncome = t => t.flow === "income" && t.dir === "in";
  K.spendAll = K.tx.filter(K.isSpend);          // every payment that happened (gross)
  K.incomeAll = K.tx.filter(K.isIncome);
  K.spend = K.spendAll.filter(t => t.net > 0);  // what still counts after netting
  K.income = K.incomeAll.filter(t => t.net > 0);
  K.netting = D.meta.netting;
  K.passthrough = D.meta.passthrough || {};
  K.gross = t => t.amount - (t.ac || 0);   // the part of a row that is really hers (a credit can be partly for the AC)
  K.savings = D.meta.savings;
  K.groups = D.meta.groups || {};
  K.parties = D.meta.parties;
  K.sum = (a, f = t => t.net) => a.reduce((s, t) => s + f(t), 0);   // money = net of back-and-forth with the same person; pass t => t.amount for gross
  K.groupBy = (a, kf) => {
    const m = new Map();
    for (const t of a) { const k = kf(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
    return m;
  };

  // Categorical colour follows the entity, never its rank: the five biggest spend categories (by full-year total)
  // get slots 1-5 for good, in every chart; everything else is the neutral grey.
  const bySpend = [...K.groupBy(K.spend, t => t.category)].map(([c, a]) => [c, K.sum(a)]).sort((a, b) => b[1] - a[1]);
  K.topCats = bySpend.slice(0, 5).map(x => x[0]);
  // Fills are a wash + texture inside an ink outline (see styles.css .f1-.f5): the five biggest categories keep their fill everywhere.
  K.fill = c => { const i = K.topCats.indexOf(c); return i < 0 ? "fo" : "f" + (i + 1); };
  K.catLabel = c => K.cats[c]?.label ?? c;
  K.EMOJI = false;   // Lokhi's rule: no emoji in UI. Flip to true to bring the category glyphs back.
  K.catEmoji = c => (K.EMOJI ? K.cats[c]?.emoji ?? "" : "");

  K.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  K.countUp = el => {
    const to = +el.dataset.count, fmt = K[el.dataset.fmt || "rs"];
    if (K.reduced) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 800;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
})();
