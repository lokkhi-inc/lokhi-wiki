---
title: "Voice, COM-B & the owl"
nav: "Voice"
summary: "How Lokhi's voice shifts at each stage, the behavioural vocabulary behind it, the owl, and the guardrails that keep the numbers kind."
order: 2
before: [stages]
after: [comb, softux]
---

## Four voices, one Lokhi

Lokhi stays the same person and gently changes her role as the person moves through the loop. The table above names each stage's lens, her role, the COM-B levers it leans on, and the pattern it tends to meet. Those patterns are described as **things that happen to people, not things people do wrong**: digit shock, for instance, is a reaction to a number, not a flaw in the reader.

A few rules hold across all four:

| Say | Instead of |
|---|---|
| "Here is where things stand." | A verdict, a grade, or a score |
| "A tighter month." | "Deficit", "shortfall", "you are short" |
| "About ¥430k a month left over." | A long exact figure as the first thing on screen |
| "Here is one easy place to look." | A list of everything that could be better |
| "This one brought you joy, so it stays." | A cut that assumes the spending was a mistake |
| "Estimate" or "confirmed." | A technical word like "unverified" |

## COM-B, in Lokhi's words

COM-B says a behaviour happens when a person has the **Capability**, the **Opportunity** and the **Motivation** for it. Each has two halves, and the glossary below says what each looks like in Lokhi.

- **Capability** (psychological and physical): being able to read a number without panic, weigh a trade-off, and do it with the time and attention they actually have.
- **Opportunity** (physical and social): the right prompt in the flow, the next step already in reach, and a setting where talking about money is ordinary.
- **Motivation** (reflective and automatic): the conscious plan, and also the feeling that arrives first. Softening fear and shame is *automatic motivation* work; choosing a scenario is *reflective*.

Every copy decision should be able to name which lever it is pulling. The [20 guided-plan steps](../data-contract/) do exactly that, one by one.

## Lokhi and the owl

**Lokhi, the Fairy Godmother,** is the guiding force across the loop. She is the one who speaks, and the one whose tone changes by stage.

**The owl** is the app's mascot: a warm, calm and logical companion. It is there for the moments that feel heavy, and it does two jobs at once: it softens the feeling, and it keeps the arithmetic steady.

| The owl does | The owl does not |
|---|---|
| Appears next to a large number, a tighter month, a summary, or an undo | Appear on every screen |
| Says one short sentence, then stops | Explain, lecture, or give a second sentence |
| Reassures, then points to the next step | Pass judgement or offer a diagnosis |
| Stays dismissible and still under reduced motion | Animate for attention or celebrate loudly |

The owl is drawn as a 1px ink line in the current design layer, with no fill, as `Design.md` asks until the hand-drawn layer arrives. It has no other framing and no role beyond being a calm presence.

## Number and scale anxiety

A big figure can alarm by digit count alone, before anyone reads what it means. The exact number is never hidden; it simply waits.

| Rule | In practice |
|---|---|
| Soften first | Hero figures use the approximate form: `₹9,59,590` becomes `~9.5L approx`. Rounded to the nearest half unit under ten, the nearest whole unit after. |
| Smaller, never bolder | Past six digits a hero number steps down from `numeral-xl` to `numeral-lg`. Both are existing tokens. Weight stays 400, as everywhere in the system. |
| Exact on demand | "Show the exact figure" sits beside every softened number. Tables and exports always carry the exact value. |
| Small stays exact | Under 10,000 the exact figure is already gentle, so it is shown as it is. |
| Locale first | INR uses lakh and crore (`L`, `Cr`); other currencies use `k` and `M`. Grouping follows the reader (`12,34,567` for INR). |
| No alarm colour | Over a plan is shown in the soft rose wash with ink first, as in `Design.md`. Never red. |

## Scroll guardrails

These are the four Visualize scrolls that most need care. The same pattern, a story told in sequence, appears in [Case Study 1](../../../visualization-capabilities/). Figure 4, below, shows each one before and after.

**Scroll 1: lead with what it shows.** The first slide opens with what the spending *says*, such as "You really focused on wellness this year" or "You invested in building a community", so the person feels a sense of investment even when cash flow is tight. The number follows, softened.

**Scroll 2: soft shapes, not climbing bars.** Tall vertical charts read like mounting cost, and heavy geometry puts off readers who are not at ease with finance. Use soft, breathable forms sized by share, in Lokhi's existing colours. Every shape keeps a direct label and a table behind it.

**Scroll 7: intent before adjustment.** High-spend categories often carry insecurity or stigma. Frame them by what they were for, such as glam-up, self-care, or a festive season that brought joy at home, and only then offer a way to adjust. Adjusting is an offer, never an assumption.

**Scroll 8: no verdict screens.** A summary must never leave the person with a diagnosis. Every one ends with a clickable, supportive path: "Here's how you can streamline your expenses" or "Here's how to change this", leading into Optimize or Grow. The owl can sit beside the sentence. The person always has somewhere to go next.

> If a screen would end on a statement about how the person did, it needs a next step beside it. The math can stay exactly as precise as it is. Only the framing changes.
