---
title: "Lokhi user journey"
nav: "Overview"
summary: "One supportive loop, four moments in time, and the small contracts that hold them together."
order: 0
before: [loop]
after: []
---

## What this is

This is the working description of how a person moves through Lokhi: what they see, what Lokhi says, what the numbers do underneath, and what they get back. It is written for the people building and researching the app, and it follows the same rule it asks of the product: **calm, plain, never judging.** That includes the tables and the schemas.

## The loop, in one sentence

> See where you are, pick a dream, see the gap against your real numbers, take one small action, and watch the progress come back to Home.

In the app that is **Visualize (Home) → Dream Lab → the gap bridge → Optimize or Grow → Home again.** Lokhi, the Fairy Godmother, guides every stage. The owl is the app's mascot: a warm, logical companion for the moments that feel heavy.

## The moment we are building toward

> “Saving ¥X/month closes this gap, and you already have ¥Y surplus.”

The aha moment is a plain calculation made against real numbers, with a concrete next step beside it. Before it, we ground the baseline gently. After it, the person moves sliders, tries a quest, makes one small change, and sees the dream strip on Home move. The [simulator](simulator/) lets you feel that moment with made-up numbers.

## Page map

| Page | What you will find | Read it when |
|---|---|---|
| [The journey as one loop](journey/) | The loop, plus First Session, First Week, First Month and Ongoing, with a swimlane | You want the whole story, in order |
| [Voice, COM-B & the owl](voice/) | Lokhi's four voices, the COM-B vocabulary, the owl, and the number and scroll guardrails | You are writing copy or designing a screen |
| [Seams & fixes](seams/) | Four small RFCs that close the gaps between screens | You are deciding what to build next |
| [Data contract](data-contract/) | Schemas, the `lokhi_dreamlab_state` migration, the 20 guided-plan steps, edge cases | You are wiring screens together |
| [Loop & Gap simulator](simulator/) | An interactive model of the gap bridge and the single XP ledger | You want to try the numbers |

## Where this sits in the wiki

```text
Lokhi wiki
├── Lokhi Atlas            problems, models, solution space
├── User journey           <- you are here
│   ├── Overview           this page
│   ├── The journey        loop + four time horizons
│   ├── Voice, COM-B & owl voice guide and guardrails
│   ├── Seams & fixes      RFCs
│   ├── Data contract      schemas and the guided-plan table
│   └── Simulator          the interactive loop
├── Visualization Capabilities   case studies
└── User Classification
```

The Atlas problem statements say *what people tell us*. The journey says *what we do about it, and how it should feel*. Where a step meets a pattern from the Atlas, the [Voice](voice/) page names the COM-B lever behind it.

## How these pages are kept honest

- The four voices, the four horizons and the 20 guided-plan steps are typed data in `src/lib/journey/`. The diagrams and tables are drawn from that data, so a table and a figure cannot disagree.
- The data contract shown on the [Data contract](data-contract/) page is the real source file, printed as it is.
- The simulator uses the same functions as the tests. If the gap math changes, the tests say so.
