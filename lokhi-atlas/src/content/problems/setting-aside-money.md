---
type: problem
id: setting-aside-money
title: I cannot set money aside (budget) for my upcoming spends & my dreams.
category: budgeting
status: draft
updated: 2026-10-30
summary: With cash, setting money aside was physical and visible. In digital banking the balance is one pooled number, so intent is invisible and spending is the default.
answers:
  problem: "I set money aside in my head for a car, and then I spend it on dining."
  claims_lead: arg-physical-boundary
  gap_lead: gap-single-bank
  position: "We overlay intent on real balances and mirror bank sub-accounts. We don't hold funds or block cards. Proposed, not agreed."
  build_lead: [feat-virtual-pockets, feat-payday-sweep]
  unknown_lead: q-aggregation-access
  decision_needed: "Agree the integrate stance, then decide which candidate features go into the MVP."
who: [anyone saving for a named goal, or budgeting for multiple spends from one pool of money]
life_events: [car purchase, home deposit, new baby, sabbatical, incoming tax bills]
resource_pools: [idle_cash_flow, cash_buffer]
arguments:
  - {id: arg-physical-boundary, claim: "Cash envelopes worked because the boundary was physical and visible; pooled digital balances removed it.", basis: founder observation, evidence: stated}
  - {id: arg-claims-on-pool, claim: "A pocket is a claim on a shared pool, so claims must reconcile with real balances and with other dreams.", basis: Lokhi backbone model, evidence: model}
  - {id: arg-graded-friction, claim: "Protection should match commitment strength; today's locks are mostly on or off.", basis: market scan 2026-10-30, evidence: assumed}
  - {id: arg-horizon-fit, claim: "Money set aside needs a horizon, and where it sits should match that horizon.", basis: Lokhi backbone model, evidence: model}
spectrum:
  axis: "Enforcement: how hard the set-aside money is to touch"
  levels: [Notional, Labelled sub-account, Withdrawal friction, Separate account, Card-level block]
  solutions:
    - {name: "Goodbudget virtual envelopes", level: 0, solves: "Intent shown next to real balances, reconciled", limits: "No enforcement; the bank balance still looks pooled", source: src-goodbudget, verification: verified}
    - {name: "YNAB categories", level: 0, solves: "Bank sync with goal tracking in categories", limits: "Same: notional only", source: src-envelope-comparison, verification: secondary}
    - {name: "みんなの銀行 ボックス (up to 20)", level: 1, solves: "Labelled goals with auto-saving", limits: "Money moves back freely, so it is a soft lock", source: src-minna, verification: secondary}
    - {name: "Monzo Pots, Starling Spaces, Revolut Pockets (UK)", level: 1, solves: "Sub-accounts inside the main account, round-ups", limits: "Single bank only; Starling Spaces share one account number", source: src-finder-uk, verification: secondary}
    - {name: "住信SBIネット銀行 目的別口座 (up to 10)", level: 2, solves: "No direct ATM or transfer withdrawal; auto-transfer", limits: "Same interest rate as the main account; one bank only", source: src-sbi, verification: verified}
    - {name: "Other banks with purpose accounts (MATSUI Bank, Mitsui Sumitomo Trust NEOBANK, GMO Aozora)", level: 2, solves: "Same idea", limits: "Rakuten Bank has no equivalent", source: src-banks-list, verification: secondary}
    - {name: "Separate bank account and card", level: 3, solves: "Full separation", limits: "More logins and onboarding", source: src-habitto, verification: secondary}
    - {name: "Envelope app (US) with auto-lock cards", level: 4, solves: "Declines purchases when an envelope lacks funds", limits: "Vendor description only; availability in Japan unknown", source: src-envelope-app, verification: unverified}
    - {name: "ワンバンク goal pockets", level: null, solves: "Unknown; headline only", limits: "Details not read", source: src-onebank, verification: unverified}
  gaps:
    - {id: gap-single-bank, gap: "Pockets live inside one bank; no cross-institution view with intent attached", evidence: assumed}
    - {id: gap-aggregator-visibility, gap: "Earmarked money may not be visible to aggregators", evidence: "anecdotal UK forum report", verification: unverified}
    - {id: gap-competing-dreams, gap: "Pockets do not know about competing dreams", evidence: model}
    - {id: gap-graded-friction, gap: "No graded friction with visible trade-offs", evidence: assumed}
    - {id: gap-horizon-fit, gap: "No fit between where money sits and its horizon", evidence: assumed}
lokhi:
  stance: integrate
  decided: false
  stands_at: {from: 0, to: 2}
  rationale: "Overlay intent on real balances (level 0) and recommend or mirror bank-native sub-accounts (levels 1-2), without holding funds."
  not_taking: [holding customer funds (licensing unchecked), card-level blocking]
  history:
    - {date: 2026-10-30, stands_at: {from: 0, to: 2}, note: "Initial proposal, not agreed"}
features:
  - {id: feat-virtual-pockets, title: "Virtual pockets with reconciliation", mvp: candidate, supports: [arg-physical-boundary, arg-claims-on-pool]}
  - {id: feat-payday-sweep, title: "Payday sweep rule", mvp: candidate, supports: [arg-physical-boundary]}
  - {id: feat-mirror-subaccounts, title: "Recommend and mirror bank sub-accounts", mvp: later, supports: [arg-physical-boundary, arg-horizon-fit], depends: "aggregation source can read sub-accounts"}
  - {id: feat-graded-friction, title: "Graded friction with visible trade-offs", mvp: later, supports: [arg-graded-friction, arg-claims-on-pool]}
  - {id: feat-horizon-fit, title: "Match pocket location to horizon", mvp: later, supports: [arg-horizon-fit]}
open_questions:
  - {id: q-aggregation-access, question: "Which sub-accounts can our aggregation source read, and can it move money between them?"}
  - {id: q-licensing, question: "What licensing applies to holding or moving customer funds in Japan?"}
  - {id: q-follow-through, question: "Do users follow through on virtual earmarks? Test in the circles."}
sources:
  - {id: src-goodbudget, title: "Goodbudget: accounts and envelopes", url: "https://goodbudget.com/help/getting-started-guide/step-2-add-accounts/", verification: verified}
  - {id: src-envelope-comparison, title: "Envelope budgeting apps compared", url: "https://www.fincomparelab.com/?p=1542", verification: secondary}
  - {id: src-minna, title: "みんなの銀行 ボックス launch coverage", url: "https://paymentnavi.com/paymentnews/106046.html", verification: secondary}
  - {id: src-sbi, title: "住信SBIネット銀行 目的別口座", url: "https://www.netbk.co.jp/contents/lineup/purpose/", verification: verified}
  - {id: src-banks-list, title: "Banks offering purpose accounts", url: "https://kabukiso.com/column/security/rakutenbank_purpose.html", verification: secondary}
  - {id: src-habitto, title: "Purpose accounts vs multiple accounts", url: "https://www.habitto.com/blogs/mokutekibetsu-kouza-nettbank-tsukakata/", verification: secondary}
  - {id: src-finder-uk, title: "Revolut vs Monzo vs Starling", url: "https://finder.com/uk/current-accounts/revolut-vs-monzo-vs-starling", verification: secondary}
  - {id: src-envelope-app, title: "Envelope app about page (vendor)", url: "https://envelopebudgeting.com/about", verification: unverified}
  - {id: src-onebank, title: "ワンバンク headline, details not read", url: "https://www.watch.impress.co.jp/img/ipw/docs/2127/033/html/ob1_o.jpg.html", verification: unverified}
---
## Why this matters for Dream Lab and Optimize

Not yet written. This section needs the team's own description of the Dream Lab and Optimize tabs, which is not in this repo yet, so it has been left empty rather than guessed.
