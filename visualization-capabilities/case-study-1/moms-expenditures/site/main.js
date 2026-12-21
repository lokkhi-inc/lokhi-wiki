// Two sections, one hash each. No hash = the story.
(() => {
  "use strict";
  const views = ["raw", "wrapped"];
  const route = () => {
    const [view, card] = location.hash.slice(1).split("/");   // #wrapped/days jumps straight to a card
    const v = views.includes(view) ? view : "wrapped";
    for (const id of views) document.getElementById("v-" + id).hidden = id !== v;
    document.querySelectorAll(".tabs a").forEach(a => a.dataset.view === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    document.documentElement.dataset.view = v;
    if (v === "wrapped") { window.K.focusStory?.(); if (card) window.K.goCard?.(card); }
  };
  addEventListener("hashchange", route);
  route();
})();
