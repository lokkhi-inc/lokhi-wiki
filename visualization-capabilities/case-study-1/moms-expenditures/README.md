# Mom's expenditures 2026

A static page built from two bank statements (SBI = income account, PNB = spending account). Two sections:

1. **Raw data** – every transaction as parsed, categorised, filterable, with the checks that prove the parse is right.
2. **Where it went** – the same data as a Spotify-Wrapped-style story: where the money came from and went (one Sankey), income, people (who gave and who got, net), where it went, month by month, favourite shops by amount, cash, savings.

Standalone: nothing here touches the Lokhi app.

## Look

Borrowed from Lokhi's design system (Hairline Almanac, `../DESIGN.md`): white paper, 1px ink rules, Cormorant Garamond against IBM Plex Mono, nothing bold, no shadows, soft pink and amber blooms rising from the bottom edge. The cover is the bloom card, every other slide gets a corner glow (rose → amber → blush). Chart fills are washes with an ink outline and a texture, so every chart still reads in greyscale; each has a table view. Lokhi's rule of no emoji in the UI is followed: `K.EMOJI` in `site/core.js` brings the category glyphs back. Fonts load from Google Fonts like Lokhi's; offline they fall back to Georgia and the system monospace.

## Run it

```sh
make setup    # once: venv + pdfplumber
make parse    # PDFs in this folder -> site/data/   (prints the reconciliation report)
make serve    # http://localhost:8080   (site/index.html also opens straight from disk)
```

`make parse MASK=1` replaces the names of private individuals with `Person NN`.

## Publishing

This is case study 1 of the Lokhi wiki and is published with it on GitHub Pages (`make deploy` at the repo root). Only `site/` is published.

The names of people in the data were replaced with made-up names, and account numbers were removed from the tools. The original statements are not in this repo, so this is now a fixed snapshot: re-running `make parse` against the real PDFs would bring the real names back and the rules and overrides here would no longer match them.

## How it works

| Stage | File | Does |
|---|---|---|
| 1 extract | `tools/extract.py` | PDF tables → typed rows. SBI and PNB layouts differ (column order, newest-first vs oldest-first). |
| 2 parse | `tools/parse.py` | scrub → categorise → pair → reconcile → write `site/data/{data.json,data.js,transactions.csv}` |
| rules | `tools/rules.py` | categories and merchant rules. Each transaction records the rule that fired and a certainty: sure / likely / guess. |
| fixes | `tools/overrides.json` | your own `"Payee name": {category, label}` corrections; they win over the rules. |
| people | `tools/people.json` | aliases for one person who appears under several labels (e.g. a Wise credit and two bank transfers), so their money nets as one; and groups (e.g. Children) shown together in the income story. |
| pass-through | `tools/passthrough.json` | money that only passed through her (the AC her children paid for, Kabir's sewa and satsang money): her payment and the money sent to cover it are filed under that category and left out of income and expenses. A credit only partly for it carries `part`. If more was sent than paid, the rest shows as "AC money" on the money-flow chart. |
| trips | `tools/trips.json` | cash taken out at ATMs in a place she travelled to (Punjab): matched on the ATM text, grouped into visits, and drawn as its own bar on the money-flow chart. |
| savings | `tools/savings.json` | the bank doesn't say how much of a matured deposit is interest. A smaller deposit made again within 14 days means the difference is interest (income) and the rest stays savings; set any other split by hand. |
| site | `site/` | plain HTML/CSS/JS, no build, no libraries. Charts are HTML/CSS/SVG. |

**Drill-down.** Bars and bands in the story open the raw table filtered to the rows behind them (a person, a category, a month, an ATM town, the RD…); a chip above the table says what you're looking at and "Back to the story" returns to the same card. People are shown in both directions so the net on the chart can be checked.

**Income / expenses / savings.** Income = pension + children + other people (net) + interest (FD interest included) + refunds. Expenses = everything netted out of the spending (above). Savings = what went into the RD this year, less what came out of the old FDs and was spent (a matured FD that wasn't put back, or the interest plus a bit of principal that wasn't): usually a net fall. The split card draws it as one Sankey: pension, children, others, the FD (interest + matured principal), her bank balance and any unmatched pass-through money pour into a box holding her SBI and PNB accounts; out of it come People (which opens into the five she sent the most to, children left out, and everyone else), home expenses (home & society, online shopping, groceries, food, Uber/Ola), the Punjab trips, other cash withdrawals and the rest; the deposit drops out of the bottom because it's kept, not spent. Both sides add up to the same total.

**Gross vs net.** The raw table is gross: every row as it happened. The story is net: money that went to a person and came back from them is offset, oldest first, and only the difference counts (`net` on each row; nothing is invented, so in − out is unchanged). A person is the bank-printed name plus the payee's bank, or an alias from `people.json`. Own-account transfers are excluded entirely.

Checks the parser runs (shown in section 1): SBI rows and totals equal the statement's own summary; every running balance is unbroken; every SBI→PNB transfer is matched to its PNB credit by IMPS/NEFT reference; money in − money out explains each account's balance change; netting cancels equal amounts each way and leaves person-to-person in − out unchanged.

## Known gaps

- **PNB export is capped at 500 rows**, so 2–8 Jul is missing from the spending account (₹39,643 net left the account in that window). Re-export that week and drop the PDF in this folder; the parser stitches exports together and the gap closes.
- UPI gives only an 8-character name and a payee handle, so ~half of payments are categorised by guess. Cash is invisible after the ATM.

## What Lokhi can take from this

- **Own-account transfers are the trap.** 157 of 1,032 rows (₹7.4L each way) are money moving between her own accounts; counting them doubles income and expense. Pair by reference number, don't guess by amount.
- **Net per counterparty, keep gross underneath.** The same person can be paid and pay back (here ₹3.08L each way). Net for headline totals, gross for the ledger, and say which is which on every screen.
- **Reconcile before you chart.** Statement totals and running balances catch dropped rows, wrapped cells and export caps immediately.
- **Show certainty.** "sure / likely / guess" plus the rule that fired makes a wrong category fixable in seconds, and a user-owned override file beats a smarter classifier.
- **Bank text is hostile**: wrapped mid-token, truncated names, account numbers and the holder's name inside descriptions. Scrub at the door, not at the display.
