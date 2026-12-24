---
title: "Loop & Gap simulator"
nav: "Simulator"
summary: "Try the loop with made-up numbers: a Home baseline, a dream, the monthly gap, one small action, and the XP that comes back."
order: 5
before: [simulator]
after: [gap]
---

## What you are looking at

The simulator is a small model of the loop, built to test the aha moment: *"Saving ¥X/month closes this gap, and you already have ¥Y surplus."*

1. **Pick a dream** and what Home says is left each month. The figures follow the app's mock data (¥900,000 in, ¥470,000 out).
2. **Read the gap bridge.** It sets the `¥X/month` the dream needs against the room you have, and says so in one plain sentence.
3. **Try one small action**, from Optimize or Grow. It begins as an *estimate*, which earns no XP. Mark it as done and the XP arrives once, on the one ledger.
4. **See Home move.** The pill shows how the dream strip would change when you return.
5. **Switch the stage** (Visualize, Dream, Optimize, Grow) to hear how Lokhi and the owl change their voice.

Slide "left over each month" below zero to meet the *tighter month* case. The numbers stay exact, and the words change.

## What it deliberately leaves out

- Scores, grades and clocks. None of them is part of the loop.
- Advice. These are made-up numbers in a model of the idea, and nothing here is a recommendation.
- Saving anywhere but your own browser. The simulator stores its state under `lokhi_journey_sim_v1`, apart from every key the app uses.

## How it is built

It is a normal Astro component, rendered fully at build time from the same functions the browser runs, so it reads correctly with JavaScript off. A small script makes it interactive once it scrolls into view and guards every `localStorage` call, so it also works when storage is blocked.

Astro's `client:visible` directive is for framework components (React, Preact, Svelte and the like), and none is installed in this wiki. Rather than add one for a single widget, the island uses an `IntersectionObserver` to do the same job. If a framework is added later, this is the one component that would move onto `client:visible`.

The gap math it runs is printed below, as it is in the repository.
