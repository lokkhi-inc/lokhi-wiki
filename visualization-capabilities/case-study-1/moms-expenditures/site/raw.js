// Section 1: every parsed transaction, categorised, filterable, with the proof that the parse is right.
(() => {
  "use strict";
  const { h, D, tx, cats, rs, rs2, dm, dmy } = window.K;
  const root = document.getElementById("v-raw");
  const PAGE = 100;
  const FLOW_TITLE = { income: "Money in", expense: "Money out", saving: "Savings", own: "Between her own accounts", pass: "Passed through her, not hers (left out)" };
  const CONF = {
    sure: ["●", "The bank's own wording says what this is."],
    likely: ["◐", "A well-known merchant or a reliable pattern."],
    guess: ["○", "Guessed from the payee's UPI handle. Could be wrong: fix it in tools/overrides.json."],
  };
  const byId = new Map(tx.map(t => [t.id, t]));
  const st = { q: "", bank: "", dir: "", conf: "", month: "", cat: "", hideOwn: false, drill: null, sort: "date", asc: false, shown: PAGE, open: new Set() };

  // ---------- head: what this is + the checks
  const checks = D.meta.checks;
  const icon = { ok: "OK", warn: "Note", fail: "Fail" };   // words, not glyphs: no emoji in the UI
  const head = h("div", { class: "raw-head" },
    h("p", { class: "kicker" }, "Section one · Raw data"),
    h("h1", {}, "Every transaction, as parsed"),
    h("p", { class: "lede" },
      `${tx.length.toLocaleString("en-IN")} rows from SBI (income) and PNB (spending), ${dm(D.meta.from)} – ${dmy(D.meta.to)}. ` +
      "The PDFs aren't in this site; account numbers, phone numbers and UPI handles are scrubbed."),
    D.meta.masked ? h("p", { class: "note" }, "Names of private individuals are masked as “Person NN”.") : null,
    h("div", { class: "links" },
      h("a", { href: "data/transactions.csv", download: "" }, "Download CSV"),
      h("a", { href: "data/data.json", download: "" }, "Download JSON")),
    h("details", { class: "checks", open: true },
      h("summary", {}, `How we know the parse is right (${checks.filter(c => c.status === "ok").length}/${checks.length} checks clean)`),
      h("ul", {}, checks.map(c =>
        h("li", { class: c.status }, h("span", { class: "ck" }, icon[c.status]),
          h("span", {}, c.label, c.detail ? h("small", {}, c.detail) : null))))));

  // ---------- people with money going both ways (what netting did)
  const ledger = h("details", { class: "checks" },
    h("summary", {}, `Back-and-forth with the same person: ₹${window.K.num(window.K.netting.cancelled)} each way counted once`),
    h("p", { class: "sub" }, "Matched by the name the bank prints plus the payee's bank, and by aliases in tools/people.json. The story counts only the net; the rows below are always gross."),
    h("table", { class: "ledger-tbl" },
      h("thead", {}, h("tr", {}, h("th", {}, "Person"), h("th", { class: "num" }, "Came in"), h("th", { class: "num" }, "Went out"), h("th", { class: "num" }, "Net"))),
      h("tbody", {}, window.K.parties.map(p => h("tr", {}, h("td", {}, p.name, h("small", {}, ` · ${p.n_in} in, ${p.n_out} out`)),
        h("td", { class: "num" }, rs(p.in)), h("td", { class: "num" }, rs(p.out)),
        h("td", { class: "num" }, (p.net > 0 ? "+" : p.net < 0 ? "−" : "") + rs(Math.abs(p.net))))))));

  // ---------- category buttons = the category filter, and the "how it was categorised" summary
  const catBox = h("div", { class: "catgrid" });
  // Money that only changes hands (passed on, own accounts) has an "out" half and an "in" half of the same rupees: show it once.
  const tot = (flow, a) => flow === "pass" || flow === "own" ? Math.max(a.in, a.out) : a.in + a.out;
  function renderCats() {
    catBox.replaceChildren();
    const agg = {};
    for (const t of tx) { const a = (agg[t.category] ??= { n: 0, in: 0, out: 0 }); a.n++; a[t.dir] += t.amount; }
    for (const flow of ["income", "expense", "saving", "own", "pass"]) {
      const slugs = Object.keys(cats).filter(c => cats[c].flow === flow && agg[c]).sort((a, b) => tot(flow, agg[b]) - tot(flow, agg[a]));
      if (!slugs.length) continue;
      catBox.append(h("h3", {}, FLOW_TITLE[flow]));
      const row = h("div", { class: "catrow" });
      for (const c of slugs) {
        const a = agg[c];
        row.append(h("button", { type: "button", class: "catbtn" + (st.cat === c ? " on" : ""), "aria-pressed": String(st.cat === c), onclick: () => { st.cat = st.cat === c ? "" : c; update(); } },
          window.K.catEmoji(c) ? h("span", { class: "e", "aria-hidden": "true" }, window.K.catEmoji(c)) : null,
          h("span", { class: "l" }, cats[c].label),
          h("span", { class: "v" }, flow === "saving" ? `${a.n} · ${rs(a.out)} put in, ${rs(a.in)} back` : `${a.n} · ${rs(tot(flow, a))}`)));
      }
      catBox.append(row);
    }
  }

  // ---------- controls: one row above everything they scope
  const sel = (key, label, opts) =>
    h("label", { class: "ctl" }, h("span", {}, label),
      h("select", { onchange: e => { st[key] = e.target.value; update(); } }, opts.map(([v, l]) => h("option", { value: v }, l))));
  const search = h("input", { type: "search", placeholder: "Search who / note…", "aria-label": "Search", oninput: e => { st.q = e.target.value.trim().toLowerCase(); update(); } });
  const hideOwn = h("input", { type: "checkbox", onchange: e => { st.hideOwn = e.target.checked; update(); } });
  const resetFilters = () => { Object.assign(st, { q: "", bank: "", dir: "", conf: "", month: "", cat: "", hideOwn: false, drill: null }); search.value = ""; hideOwn.checked = false; controls.querySelectorAll("select").forEach(s => (s.value = "")); };
  const clear = h("button", { type: "button", class: "ghost", onclick: () => { resetFilters(); update(); } }, "Clear filters");
  const controls = h("div", { class: "controls" },
    h("label", { class: "ctl grow" }, h("span", {}, "Search"), search),
    sel("bank", "Account", [["", "Both"], ["SBI", "SBI (income)"], ["PNB", "PNB (spending)"]]),
    sel("dir", "Direction", [["", "In & out"], ["in", "Money in"], ["out", "Money out"]]),
    sel("month", "Month", [["", "Whole year"], ...window.K.MONTH.map((m, i) => [String(i + 1).padStart(2, "0"), m])]),
    sel("conf", "Category certainty", [["", "Any"], ["sure", "● sure"], ["likely", "◐ likely"], ["guess", "○ guess"]]),
    h("label", { class: "ctl check" }, hideOwn, h("span", {}, "Hide own-account moves")),
    clear);

  // ---------- "showing": set when a chart in the story sends you here
  const drillBar = h("div", { class: "drill", hidden: true });
  function renderDrill() {
    drillBar.hidden = !st.drill;
    if (!st.drill) return;
    drillBar.replaceChildren(h("span", { class: "dl" }, "Showing"), h("b", {}, st.drill.label),
      h("span", { class: "dn" }, `${st.drill.ids.size.toLocaleString("en-IN")} ${st.drill.ids.size === 1 ? "row" : "rows"}`),
      h("button", { type: "button", class: "ghost", onclick: () => history.back() }, "← Back to the story"),
      h("button", { type: "button", class: "ghost", onclick: () => { st.drill = null; update(); } }, "Show everything"));
  }
  window.K.rawShow = (label, list) => { resetFilters(); st.drill = { label, ids: new Set(list.map(t => t.id)) }; update(); };
  window.K.rawScroll = () => drillBar.scrollIntoView({ block: "start", behavior: "instant" });

  // ---------- table
  const summary = h("p", { class: "summary", "aria-live": "polite" });
  const tbody = h("tbody");
  const more = h("button", { type: "button", class: "more", onclick: () => { st.shown += PAGE; renderRows(); } }, "Show more");
  const th = (key, label, cls = "") =>
    h("th", { scope: "col", class: cls, "aria-sort": st.sort === key ? (st.asc ? "ascending" : "descending") : "none" },
      key ? h("button", { type: "button", class: "sort", onclick: () => { st.asc = st.sort === key ? !st.asc : false; st.sort = key; update(); } }, label, st.sort === key ? (st.asc ? " ↑" : " ↓") : "") : label);
  const thead = h("thead");
  function renderHead() {
    thead.replaceChildren(h("tr", {}, th("date", "Date"), th("", "Acct"), th("", "Who · what"), th("", "Category"), th("amount", "Amount", "num"), th("", "Balance", "num hide-s"), th("", "Certainty")));
  }

  let rows = [];
  function filter() {
    rows = tx.filter(t =>
      (!st.bank || t.bank === st.bank) && (!st.dir || t.dir === st.dir) && (!st.conf || t.conf === st.conf) &&
      (!st.month || t.date.slice(5, 7) === st.month) && (!st.cat || t.category === st.cat) && (!st.drill || st.drill.ids.has(t.id)) &&
      !(st.hideOwn && t.flow === "own") &&
      (!st.q || `${t.who} ${t.party || ""} ${t.group || ""} ${t.note} ${cats[t.category].label} ${t.channel} ${t.amount}`.toLowerCase().includes(st.q)));
    const k = st.sort === "amount" ? t => t.amount : t => t.date + t.id;
    rows.sort((a, b) => (k(a) > k(b) ? 1 : k(a) < k(b) ? -1 : 0) * (st.asc ? 1 : -1));
  }

  function rowEl(t) {
    const open = st.open.has(t.id);
    const tr = h("tr", { class: "r" + (t.flow === "own" ? " own" : "") + (open ? " open" : ""), tabindex: "0", "aria-expanded": String(open), onclick: toggle, onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } } },
      h("td", { class: "date" }, dm(t.date)),
      h("td", {}, h("span", { class: "bk " + t.bank.toLowerCase() }, t.bank)),
      h("td", { class: "who" }, h("b", {}, t.who), h("small", {}, t.note)),
      h("td", {}, h("span", { class: "chip" }, window.K.catEmoji(t.category) ? h("span", { "aria-hidden": "true" }, window.K.catEmoji(t.category)) : null, cats[t.category].label)),
      h("td", { class: "num amt " + t.dir }, (t.dir === "in" ? "+" : "−") + rs2(t.amount),
        t.party && t.net !== t.amount ? h("small", {}, t.net ? `counts ${rs2(t.net)} net` : "cancelled out") : null),
      h("td", { class: "num bal hide-s" }, t.balance == null ? "" : rs2(t.balance)),
      h("td", { class: "conf " + t.conf, title: CONF[t.conf][1] }, h("span", { "aria-hidden": "true" }, CONF[t.conf][0] + " "), t.conf));
    function toggle() { st.open.has(t.id) ? st.open.delete(t.id) : st.open.add(t.id); renderRows(); tbody.querySelector(`[data-id="${t.id}"]`)?.focus(); }
    tr.dataset.id = t.id;
    if (!open) return [tr];
    const p = t.pair ? byId.get(t.pair) : null;
    return [tr, h("tr", { class: "detail" }, h("td", { colspan: "7" },
      h("dl", {},
        h("dt", {}, "Bank's wording (scrubbed)"), h("dd", { class: "mono" }, t.raw),
        h("dt", {}, "Channel"), h("dd", {}, t.channel + (t.via ? ` · payee bank ${t.via}` : "")),
        h("dt", {}, "Categorised by"), h("dd", {}, h("code", {}, t.rule), " — ", CONF[t.conf][1]),
        p ? [h("dt", {}, "Matched with"), h("dd", {}, `${p.bank} ${dm(p.date)} · ${p.dir === "in" ? "+" : "−"}${rs2(p.amount)} (same IMPS/NEFT reference)`)] : null,
        t.party ? [h("dt", {}, "Netting"), h("dd", {}, `Person: ${t.party}. Counts as ${rs2(t.net)} of ${rs2(t.amount)}, after offsetting money that went the other way with them (oldest first).`)] : null,
        t.group ? [h("dt", {}, "Group"), h("dd", {}, t.group)] : null,
        t.ac ? [h("dt", {}, "Pass-through"), h("dd", {}, `${rs2(t.ac)} of this was sent for the AC and is left out; the other ${rs2(t.amount - t.ac)} counts as income.`)] : null,
        t.trip ? [h("dt", {}, "Trip"), h("dd", {}, `Cash taken out in ${t.place}: counted as "${(D.meta.trips[t.trip] || {}).label || t.trip}" on the money-flow chart (tools/trips.json).`)] : null,
        t.flow === "pass" ? [h("dt", {}, "Pass-through"), h("dd", {}, `${cats[t.category].label}: this row and its other half are left out of income and expenses (tools/passthrough.json).`)] : null,
        t.rule === "sbi-maturity" ? [h("dt", {}, "Interest in this credit"), h("dd", {}, t.interest ? `${rs2(t.interest)}, derived: the matured amount minus the smaller deposit made again within 14 days.` : "unknown, so counted as principal. If you know it, set it in tools/savings.json.")] : null,
        h("dt", {}, "Row id"), h("dd", { class: "mono" }, t.id))))];
  }

  function renderRows() {
    tbody.replaceChildren(...rows.slice(0, st.shown).flatMap(rowEl));
    more.hidden = rows.length <= st.shown;
    more.textContent = `Show ${Math.min(PAGE, rows.length - st.shown)} more (${rows.length - st.shown} left)`;
  }
  function update() {
    filter(); renderHead(); renderCats(); renderDrill();
    const inn = rows.filter(t => t.dir === "in").reduce((s, t) => s + t.amount, 0), out = rows.filter(t => t.dir === "out").reduce((s, t) => s + t.amount, 0);
    summary.textContent = `${rows.length.toLocaleString("en-IN")} of ${tx.length.toLocaleString("en-IN")} rows · in ${rs(inn)} · out ${rs(out)}` +
      (rows.some(t => t.flow === "own") ? " · includes moves between her own accounts" : "") +
      (rows.some(t => t.net !== t.amount) ? " · gross, before netting" : "");
    st.shown = PAGE;
    renderRows();
  }

  root.append(h("div", { class: "wrap" }, head, ledger, h("p", { class: "sub" }, "Everything on this page is gross: each row as it happened. The story nets out money that went back and forth with the same person."), catBox, controls, drillBar, summary,
    h("div", { class: "tbl-scroll" }, h("table", { class: "txns" }, h("caption", { class: "sr" }, "All transactions"), thead, tbody)), more));
  update();
})();
