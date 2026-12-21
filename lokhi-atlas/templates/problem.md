---
type: problem
id: {{id}}
title: "TODO: one sentence stating the user problem"
category: {{category}}
status: draft
updated: {{date}}
summary: "TODO: two or three sentences on what goes wrong for users and why."
# Six answers on the card face. Each of problem, position and decision_needed is 140 characters or fewer.
# Leads are ids from this card: an argument, a gap, an open question; build_lead lists features that are mvp in or candidate.
answers:
  problem: "TODO: what goes wrong, for whom, and when"
  claims_lead: ""
  gap_lead: ""
  position: "TODO: what we do and what we don't"
  build_lead: []
  unknown_lead: ""
  decision_needed: "TODO: what the founders need to decide"
who: []
life_events: []
resource_pools: []
# - {id: arg-..., claim: "...", basis: "...", evidence: stated|assumed|model|secondary|verified, source: src-... (optional)}
arguments: []
spectrum:
  axis: "TODO: what varies from left to right"
  levels: []
  # - {name: "...", level: 0 (or null if unplaced), solves: "...", limits: "...", source: src-..., verification: verified|secondary|unverified}
  solutions: []
  # - {id: gap-..., gap: "...", evidence: assumed|model|..., verification: unverified (required if evidence is free text)}
  gaps: []
lokhi:
  stance: undecided
  decided: false # only the founder sets this to true
  stands_at: null # {from: 0, to: 1}, required for solve, integrate and partial
  rationale: "Not yet discussed."
  not_taking: []
  history: []
# - {id: feat-..., title: "...", mvp: candidate|later|no, supports: [arg-...], depends: "..." (optional)}
features: []
# - {id: q-..., question: "...", owner: "name (optional)", blocks: [feat-...] (optional), status: open|resolved (default open)}
open_questions: []
# - {id: src-..., title: "...", url: "https://...", verification: verified|secondary|unverified}
sources: []
---
