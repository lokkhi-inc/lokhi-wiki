// Small hairline drawings for the bottom of each card: 1px ink, a wash of colour in places, drawn by hand as SVG strings.
// K.doodle("cash") returns a decorative <div class="doodle">; styles.css sets stroke, fills and layout.
(() => {
  "use strict";
  const K = window.K;
  const f = n => +n.toFixed(1);

  const coin = (cx, cy, r = 9, tint = "amber") =>
    `<circle class="t-${tint}" cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${f(r - 2.6)}" stroke-width=".6"/>` +
    `<text x="${cx}" y="${f(cy + r * 0.36)}" text-anchor="middle" font-size="${f(r * 1.05)}">₹</text>`;

  const note = (x, y, w = 60, h = 28, rot = 0, tint = "sprout") => {
    const cx = x + w / 2, cy = y + h / 2;
    return `<g transform="rotate(${rot} ${cx} ${cy})"><rect class="t-${tint}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>` +
      `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" rx="2" stroke-width=".6"/>` +
      `<circle class="p" cx="${cx}" cy="${cy}" r="${f(h * 0.24)}"/><text x="${cx}" y="${f(cy + h * 0.1)}" text-anchor="middle" font-size="${f(h * 0.3)}">₹</text></g>`;
  };

  // a bundle of notes seen from the front: each note a little higher than the last, one paper band round the middle
  const bundle = (x, base, n, w = 58) => {
    const h = 16, step = 5, top = base - h - (n - 1) * step;
    let s = "";
    for (let i = 0; i < n; i++) s += `<rect class="p" x="${x}" y="${base - h - i * step}" width="${w}" height="${h}" rx="2.5"/>`;
    s += `<rect x="${x + 4}" y="${top + 3}" width="${w - 8}" height="${h - 6}" rx="2" stroke-width=".6"/><circle class="t-sprout" cx="${f(x + w * 0.34)}" cy="${f(top + h / 2)}" r="4.2"/>`;
    s += `<rect class="t-amber" x="${f(x + w * 0.62)}" y="${top - 1}" width="9" height="${(n - 1) * step + h + 2}"/>`;
    return s;
  };

  // a stack of flat coins
  const pile = (x, base, n, tint = "amber") => {
    let s = "";
    for (let i = 0; i < n; i++) s += `<rect class="t-${tint}" x="${x}" y="${base - 7 - i * 7}" width="34" height="7" rx="3.5"/>`;
    return s;
  };

  const GROUND = `<path d="M4 81H316"/>`;
  const purse = (x, base, w = 56) =>   // a drawstring bag with a bow
    `<path class="t-rose" d="M${x + 14} ${base - 38} C${x - 12} ${base - 28} ${x - 8} ${base} ${x + 10} ${base} H${x + w - 10} C${x + w + 8} ${base} ${x + w + 12} ${base - 28} ${x + w - 14} ${base - 38}Z"/>` +
    `<path d="M${x + 14} ${base - 38} Q${x + w / 2} ${base - 45} ${x + w - 14} ${base - 38}"/><path d="M${x + w / 2} ${base - 41} q-10 -12 -15 -2 M${x + w / 2} ${base - 41} q10 -12 15 -2"/>`;

  const scenes = {
    // stacks of cash with a note flying off and coins on the ground
    cash: GROUND + bundle(14, 81, 3) + bundle(82, 81, 6) + bundle(150, 81, 4) + note(214, 6, 56, 26, -16) +
      `<path d="M204 36q6-2 9-9" stroke-dasharray="2 3"/>` + coin(250, 71, 9) + coin(270, 73, 8, "peach") + coin(294, 68, 9) + coin(300, 40, 8),

    // coins rolling towards a purse
    cover: GROUND + `<path d="M6 71h12M52 71h12" stroke-dasharray="2 3"/>` + coin(40, 71, 10) + coin(86, 71, 10, "peach") + coin(132, 71, 10, "sprout") +
      purse(228, 81) + coin(256, 64, 9) + `<path d="M302 22l6-6M308 34h9M296 12V4"/>`,

    // a wallet with notes flying out
    total: `<rect class="t-peach" x="30" y="36" width="120" height="44" rx="8"/><path d="M30 50H150"/><rect class="p" x="116" y="54" width="34" height="16" rx="5"/><circle cx="130" cy="62" r="3"/>` +
      note(52, 8, 54, 25, -14) + note(110, 4, 54, 25, 9, "amber") + `<path d="M176 24q22-12 44 4" stroke-dasharray="2 3"/>` +
      coin(230, 32, 8) + coin(262, 18, 8, "peach") + coin(292, 40, 9) + `<path d="M176 56q22-10 44 3" stroke-dasharray="2 3"/>`,

    // a tree whose leaves are coins, and some saved piles beside it
    in: GROUND + pile(20, 81, 3) + pile(62, 81, 5, "sprout") + pile(104, 81, 2, "peach") +
      `<path d="M236 81V56M236 66l-14-12M236 60l16-12"/>` + coin(236, 38, 12) + coin(212, 46, 10, "peach") + coin(260, 42, 10, "sprout") + coin(222, 22, 9) + coin(252, 22, 9, "peach") +
      coin(290, 66, 7),

    // two people passing money both ways: give and take
    people: GROUND +
      `<circle cx="60" cy="30" r="9"/><path class="t-peach" d="M40 81Q40 48 60 48Q80 48 80 81Z"/>` +
      `<circle cx="260" cy="30" r="9"/><path class="t-blush" d="M240 81Q240 48 260 48Q280 48 280 81Z"/>` +
      `<path d="M88 34Q160 4 232 34" stroke-dasharray="2 3"/><path d="M226 28l6 6-8 3"/>` + note(138, 8, 44, 20, -4) +
      `<path d="M232 58Q160 82 88 58" stroke-dasharray="2 3"/><path d="M94 52l-6 6 8 3"/>` + coin(160, 70, 8, "peach"),

    // a birthday cake and balloons
    months: GROUND + `<ellipse class="t-rose" cx="60" cy="34" rx="13" ry="17"/><path d="M60 51q-6 14 4 30"/><ellipse class="t-amber" cx="92" cy="26" rx="12" ry="15"/><path d="M92 41q8 16-2 40"/>` +
      `<ellipse class="t-sprout" cx="124" cy="40" rx="11" ry="14"/><path d="M124 54q-6 14 2 27"/>` +
      `<path d="M186 81H298"/><rect class="t-peach" x="200" y="50" width="84" height="30" rx="4"/><path class="t-blush" d="M200 58q7 9 14 0t14 0t14 0t14 0t14 0t14 0V50H200Z"/>` +
      `<path d="M224 50V36M242 50V36M260 50V36"/><path class="t-amber" d="M224 34q-4-7 0-12q4 5 0 12ZM242 34q-4-7 0-12q4 5 0 12ZM260 34q-4-7 0-12q4 5 0 12Z"/>`,

    // a Flipkart-style bag with a big "f", parcels beside it, and a dotted delivery path
    shops: GROUND + `<path class="t-peach" d="M196 32H262L268 81H190Z"/><path d="M214 32C214 12 244 12 244 32"/>` +
      `<text x="229" y="70" text-anchor="middle" font-size="42" font-style="italic">f</text>` +
      `<rect class="t-amber" x="124" y="54" width="52" height="27" rx="2"/><path d="M150 54V81M124 62H176"/>` +
      `<rect class="t-sprout" x="88" y="66" width="30" height="15" rx="2"/><path d="M103 66V81"/>` +
      `<path d="M276 70q14-2 22-14t6-30" stroke-dasharray="2 3"/><path d="M300 30l4-6 4 6"/><circle class="t-rose" cx="304" cy="14" r="5"/>` +
      `<path d="M14 70q14-2 22 0" stroke-dasharray="2 3"/>`,

    // two people sharing money through a QR code: the UPI picture of sending to a person
    out: GROUND +
      `<circle cx="50" cy="30" r="9"/><path class="t-peach" d="M30 81Q30 48 50 48Q70 48 70 81Z"/><rect class="t-sprout" x="66" y="52" width="11" height="19" rx="2"/><path d="M69 57h5M69 61h5"/>` +
      `<circle cx="270" cy="30" r="9"/><path class="t-blush" d="M250 81Q250 48 270 48Q290 48 290 81Z"/><rect class="t-sprout" x="243" y="52" width="11" height="19" rx="2"/><path d="M246 57h5M246 61h5"/>` +
      `<rect class="p" x="136" y="14" width="48" height="48" rx="4"/>` +
      `<rect x="142" y="20" width="14" height="14"/><rect class="k" x="145" y="23" width="8" height="8"/>` +
      `<rect x="164" y="20" width="14" height="14"/><rect class="k" x="167" y="23" width="8" height="8"/>` +
      `<rect x="142" y="42" width="14" height="14"/><rect class="k" x="145" y="45" width="8" height="8"/>` +
      `<rect class="k" x="162" y="40" width="4" height="4"/><rect class="k" x="170" y="42" width="4" height="4"/><rect class="k" x="176" y="38" width="4" height="4"/>` +
      `<rect class="k" x="164" y="50" width="4" height="4"/><rect class="k" x="172" y="52" width="4" height="4"/><rect class="k" x="178" y="48" width="4" height="4"/><rect class="k" x="160" y="46" width="3" height="3"/>` +
      `<path d="M82 50Q100 22 132 30" stroke-dasharray="2 3"/><path d="M128 25l6 5-7 3"/>` + coin(104, 28, 7) +
      `<path d="M188 30Q220 22 238 50" stroke-dasharray="2 3"/><path d="M233 44l5 7-8 1"/>` + coin(214, 30, 7, "peach"),

    // a piggy bank that has been smashed: two halves, coins everywhere, a hammer
    save: GROUND +
      `<g transform="translate(-9 1) rotate(-5 120 62)"><path class="t-rose" d="M150 28A46 26 0 0 0 150 80L146 72L152 64L145 56L152 48L146 40Z"/><path d="M128 32l6-14l12 14"/><rect class="t-rose" x="124" y="72" width="12" height="9" rx="3"/><path d="M104 52q-12-6-6-16q6 6-2 10"/></g>` +
      `<g transform="translate(12 1) rotate(6 180 62)"><path class="t-rose" d="M150 28A46 26 0 0 1 150 80L154 72L148 64L155 56L148 48L154 40Z"/><ellipse class="t-blush" cx="196" cy="56" rx="9" ry="8"/><circle cx="193" cy="55" r=".9"/><circle cx="199" cy="55" r=".9"/><circle cx="178" cy="46" r="2"/><rect class="t-rose" x="166" y="72" width="12" height="9" rx="3"/></g>` +
      coin(150, 36, 8) + coin(146, 71, 8, "peach") + coin(122, 74, 7) + coin(172, 74, 8, "sprout") + coin(100, 75, 7, "peach") + coin(206, 75, 7) +
      `<path d="M160 30l5-8M140 26l-4-8M152 24v-9"/>` +
      `<g transform="rotate(32 270 60)"><rect class="t-amber" x="250" y="40" width="32" height="14" rx="2"/><rect class="p" x="264" y="54" width="6" height="30" rx="2"/></g>`,
  };

  K.doodle = name => K.h("div", { class: "doodle", "aria-hidden": "true", html: `<svg viewBox="0 0 320 84" role="presentation" focusable="false">${scenes[name]}</svg>` });
})();
