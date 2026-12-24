---
title: "Seams & fixes"
nav: "Seams & fixes"
summary: "Four small RFCs that close the gaps between Home, Dream Lab, Optimize and Grow, in the order worth doing them."
order: 3
before: [seams]
after: []
---

## What a seam is

A seam is a place where two screens each work well alone, and the person has to carry something across by hand: a number they typed twice, a reward counted in two places, a tap that shows progress but does not take them anywhere. None of these is anyone's mistake; they are what a loop looks like before it is joined up. Figure 2 above shows the four.

## Priority

| # | Seam | Fix | Priority | Why this order |
|---|---|---|---|---|
| 1 | The guided plan is separate from the app | **RFC-1** Make the guided plan the onboarding spine | P0 | Everything else hydrates from it |
| 2 | Dream Lab does not know Home's numbers | **RFC-2** Feed Home's real numbers into Dream Lab | P0 | Makes the gap calculation true, not illustrative |
| 3 | Two reward balances | **RFC-3** One XP ledger | P1 | Small, and removes a quiet confusion |
| 4 | The dream strip shows progress and goes nowhere | **RFC-4** Deep-link the strip | P1 | Closes the loop visibly |

## RFC-1: the guided plan as the onboarding spine

**The gap.** The 20-step Guided Plan teaches and sets pace, but its simulations live inside the plan. The numbers a person chooses there do not become a dream.

**The proposal.** Treat the plan as the spine of onboarding. Its simulate steps run inline, hand their result to a pre-seeded dream, and the last step lands on Home with a real progress and milestone summary. Each step carries a deep link ([the table](../data-contract/)) so a person can leave and return to the same place.

**Done when.** A person who finishes step 20 sees a dream on the Home strip that came from a step they took, with the number they chose.

**Care.** "Save and continue anytime" is already in step 1's copy. Keep it true.

## RFC-2: Home's real numbers in Dream Lab

**The gap.** Dream Lab calculates against its own numbers, so the gap can disagree with what Home just showed.

**The proposal.** Hydrate `lokhi_dreamlab_state` from Home's canonical snapshot: `monthly_surplus_jpy` and `liquid_savings_jpy`, each carrying a provenance tag. The migration is in the [data contract](../data-contract/). The payload carries no health score and no as-of date, so nobody opens Dream Lab to a grade or a timestamp.

**Done when.** The `¥X/month` on a dream and the surplus on Home always come from one snapshot, and a missing input shows as an estimate.

**Care.** A negative surplus is a tighter month. It is shown without alarm, and the owl says so in one sentence.

## RFC-3: one XP ledger

**The gap.** Dream Lab counts coins per quest and Home counts XP, so one afternoon's effort can show up as two small numbers in two places.

**The proposal.** One append-only XP ledger. Coins migrate one for one. Optional cosmetic or quest tags can stay as labels on an entry and never hold a balance. Unconfirmed actions earn nothing yet; confirmed ones earn once. Undoing never subtracts.

**Done when.** There is exactly one XP number in the app, and it only goes up.

**A small thing we noticed.** The app's guided plan declares `totalXp: 620`, while its 20 steps add up to 600. Deriving the total from the steps will keep the two in step and avoid a number that never quite fills.

## RFC-4: the dream strip opens the dream

**The gap.** The strip on Home shows how far each dream has come, and tapping it does not take you there.

**The proposal.** Strip taps route to `/dream-lab/<dreamId>`. On return, a small "Back to Home" pill shows what changed (for example, `18% → 24%`), so the person sees the effect of what they just did.

**Done when.** Any badge on the strip opens its dream in one tap, and coming back shows the movement.

**Care.** The pill shows movement only. It never shows a deficit, a rank, or another dream's progress.
