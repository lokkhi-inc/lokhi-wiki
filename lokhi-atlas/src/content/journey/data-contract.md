---
title: "Data contract"
nav: "Data contract"
summary: "The small payloads that cross each arrow of the loop, how an older saved state is brought forward, the 20 guided-plan steps, and what to do in the unusual cases."
order: 4
before: []
after: [types, migrate, steps]
---

## Principles

- **Small on purpose.** Each arrow carries only what the next screen needs.
- **No score, no clock.** `health_score` and `as_of_date` are not in any loop payload, so nobody meets a grade or a timestamp on the way into a dream. The migration removes them if an older state has them.
- **Honest about certainty.** Every money payload carries `provenance`: `verified`, `imported`, `gentle_estimate` or `unverified`. The person sees two words: "confirmed" and "estimate".
- **Whole yen.** Money is an integer number of yen in fields ending `_jpy`. Display formatting never changes the stored value.

## What crosses each arrow

| From → to | Fields | Notes |
|---|---|---|
| **Home → Dream Lab** | `monthly_surplus_jpy`, `liquid_savings_jpy`, `provenance` | Surplus may be negative. That is a tighter month. |
| **Dream Lab → loop state** | `active_dream_id`, `target_jpy`, `target_date`, `monthly_gap_jpy`, `selected_scenario_id`, `provenance` | `monthly_gap_jpy` is `0` when the dream is already covered. |
| **Optimize / Grow → Home & Dream Lab** | `action_id`, `source`, `estimated_monthly_delta_jpy`, `completed_at`, `xp_awarded`, `provenance` | `completed_at` is `null` and `xp_awarded` is `0` until the action is confirmed. |

The complete TypeScript is printed below, straight from `src/lib/journey/types.ts`.

## The gap, exactly

The math is deliberately plain. With `remaining = max(0, target − saved)` and `months` rounded up to at least one:

```text
monthly_gap_jpy = ceil(remaining / months)
available_jpy   = max(0, monthly_surplus_jpy + pledged_or_confirmed_extra)
headroom_jpy    = available_jpy − monthly_gap_jpy       // positive: room to spare
```

When `headroom_jpy` is zero or more, the line reads *"Saving ¥X/month closes this gap, and you already have ¥Y surplus."* When it is below zero, the line gives the same `¥X/month` and says how much more room would close it, then points to one small action. The code is below and the [simulator](../simulator/) runs it.

## Bringing `lokhi_dreamlab_state` forward

The Dream Lab keeps its state under `lokhi_dreamlab_state` in `localStorage`. Version 2 adds the loop, the Home snapshot and the single ledger. The migration is read-only toward anything it does not understand: unknown keys are kept under `ui`, so pinned task cards and expedition positions survive.

| Older state | Becomes |
|---|---|
| Dream with `status` not in `exploring / active / completed / retired` | `exploring`, so nothing is lost or hidden |
| Dream `target` or `target_jpy` | `target_jpy`, `null` if missing |
| Per-dream or top-level `coins` | One `migrated_coins` entry on the ledger at **1 coin = 1 XP** (`COINS_TO_XP`), so the visible total does not drop |
| `health_score`, `as_of_date`, anywhere in the tree | **Removed**, always |
| Anything else (`board`, positions, pinned cards) | Kept as it is under `ui` |
| No saved state, or something unreadable | A fresh, empty v2 state; no error is shown |

Rules for the code that reads it:

1. Never throw on bad input. Fall back to a fresh state.
2. Write the migrated state back only after the page has loaded and the person has acted, never on first read.
3. Keep `lokhi_dreamlab_state` separate from `lokhi_state` (Home) and `lokhi_guided_journey`. The wiki simulator uses its own `lokhi_journey_sim_v1`, so a demo can never touch a real plan.

## The guided plan, step by step

The 20 steps below are the app's own `guidedPlanJourney` (title, phase, type, XP), with a proposed deep link, the COM-B levers each leans on, the pattern it meets, and a copy hook. Hooks are written to be kind by default.

## Unusual cases

These are ordinary moments, handled gently. In each, the math stays exact and only the words change.

### A tighter month (`monthly_surplus_jpy` below zero)

- Store the value as it is. Never clamp it, since the number is true.
- Say "a tighter month", never "deficit" or "shortfall". The owl adds one sentence: "This month is tighter. That's information, not a mistake."
- Treat room as `0` for the gap bridge. Show the `¥X/month` the dream needs, and offer one Optimize action as the first step. No other dream or rank is shown.
- Home does not turn a colour. If a colour is needed it is the soft rose wash, with ink saying the same thing first.

### Retiring a dream

- Status becomes `retired`. The dream, its notes and its XP stay on record.
- It leaves the Home strip, and its share of the surplus returns to the others.
- Retiring can be undone at any time, and there is no countdown on it.
- Copy: "Set this one down for now. It is still here if you want it back."

### Undoing an unconfirmed action

- A plan that was never confirmed is simply removed. It earned nothing, so the ledger has nothing to take back.
- The estimate leaves the gap bridge at once and the dream strip returns to where it was.
- Copy: "Taken off the plan. Nothing else changes."

### Undoing a confirmed action

- XP that was awarded stays. Effort that happened is not subtracted, and the balance only goes up.
- The entry gets a note ("action undone; the XP stays"), and the monthly delta is removed from the bridge.
- Copy: "Undone. The XP you earned stays with you."

### Missing or seasonal expense tags

- Without a tag, treat the month as ordinary and use the trailing average for the baseline, with `provenance: gentle_estimate`.
- A `festive` or `seasonal` tag moves that spend out of the ordinary baseline into its own line, so a festival month does not distort the steady figure.
- Show "estimate" beside the number, and let the person add the tag whenever they like. A tag only changes the picture. It never changes the stored transactions.
- Copy: "We've treated this as a usual month for now. Tell us if it was a festive one."

### Missing baseline inputs

- Use `gentle_estimate` from what we do have, and say so in words. Do not hide the number.
- Never block the loop on a missing input. A rough gap is more useful than none, and it improves as inputs arrive.

### Dream already covered

- `monthly_gap_jpy` is `0`. The line reads "This dream is already funded." There is nothing to do, so no action is pushed.
