#!/usr/bin/env python3
"""Stage 2: statement rows -> scrubbed, categorised transactions + a reconciliation report.

    .venv/bin/python tools/parse.py [--mask-people]

Reads every *.pdf in the project root (SBI = income account, PNB = spending account; told apart by IFSC),
writes site/data/{data.json,data.js,transactions.csv}. The PDFs themselves never go into the site.

Scrubbed on the way out: account/phone/UPI-handle/PAN numbers and the holder's name/address. What stays is
what a person needs to recognise a payment: date, amount, who (bank-truncated), channel, category.
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import extract
import rules

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data"
FLOW = {slug: meta[2] for slug, meta in rules.CATEGORIES.items()}

IMPS_SBI = re.compile(r"IMPS/(\d+)/(\S+?)-\s*[xX]{2}(\d+)-\s*(.+?)\s*/(.+?)\s+\d{10,}\s+AT\b")


# ---------------------------------------------------------------- helpers
def f2(d):
    return float(Decimal(d).quantize(Decimal("0.01")))


def nice(name):
    """Bank-truncated names come ALLCAPS or lowercase; make them readable."""
    name = " ".join(name.split())
    return name.title() if name.isupper() or name.islower() else name


HOLDER_RE = None   # set in main(): the account holder's own name, read from the statement header


def scrub(s):
    s = re.sub(r"\bOF Mrs\.?\s+[A-Z][A-Za-z ]*?(?=\s+AT\s+\d{5}|$)", "OF holder", s)   # SBI own-account lines carry her name
    s = re.sub(r"\s+(?:\d{10,}\s+)?AT\s+\d{5}\b.*$", "", s)                          # trailing branch code + branch name
    if HOLDER_RE:
        s = HOLDER_RE.sub(lambda m: "holder" + (" " if m.group()[-1:].isspace() else ""), s).strip()
    s = re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b", "PAN••••", s)          # PAN on the tax-refund credit
    return re.sub(r"\d{6,}", lambda m: "…" + m.group()[-4:], s)  # refs / accounts / phones -> last 4 only


def join_wrapped(desc):
    """PNB wraps remarks inside the cell. A wrap in the UPI *name* field happened at a space ('M S' / 'PAKO');
    a wrap anywhere later split a long token ('…0000000000' / '@rapl'), so it must be glued back with no space."""
    parts = desc.split("\n")
    s = parts[0]
    for nxt in parts[1:]:
        s += ("" if s.endswith(("-", "_", "/", "\\")) else " " if s.count("/") <= 3 else "") + nxt
    return s


def title_loc(s):
    return nice(re.sub(r"\s+", " ", s.replace("\\", " ").replace("+", " ")).strip())


def month_name(mon, yy):
    return f"{mon.title()} 20{yy}"


# ---------------------------------------------------------------- SBI
def classify_sbi(r):
    """-> dict(category, who, note, channel, rule, conf, key?)   key = id used to pair with the PNB side."""
    d, cr = r["desc"], r["type"] == "CR"

    def res(category, who, note, channel, rule, conf, key=None):
        return dict(category=category, who=who, note=note, channel=channel, rule=rule, conf=conf, key=key)

    if m := re.search(r"ATM WDL ATM CASH\s+\d+\s+(.*)", d):
        return res("cash", title_loc(m[1]), "Cash from ATM", "ATM", "sbi-atm", "sure")
    if m := re.search(r"CEMTEX DEP BY PEN ([A-Z]{3}),(\d{2}) \(TDS\d+\)\s+(\w+)", d):
        extra = m[3] == "DAR"
        return res("pension", "Pension", f"{month_name(m[1], m[2])}" + (" · DAR add-on" if extra else ""),
                   "Pension", "sbi-pension", "sure")
    if "ITDTAX REFUND" in d:
        return res("tax-refund", "Income Tax Dept", "Refund " + (re.search(r"\d{4}-\d{2}", d) or [""])[0], "Govt", "sbi-itr", "sure")
    if "INTEREST CREDIT" in d:
        return res("interest", "SBI", "Savings interest", "Bank", "sbi-interest", "sure")
    if "ATMCard AMC" in d:
        return res("fees", "SBI", "Debit-card annual fee", "Bank", "sbi-amc", "sure")
    if "INB e-RD" in d or d.startswith("DIRECT DR"):
        return res("deposits", "Recurring deposit", "RD instalment", "Deposit", "sbi-rd", "likely")
    if "FIRDFTFRREF" in d:
        return res("deposits", "New deposit", "Year-end balance moved into a deposit", "Deposit", "sbi-fd", "likely")
    if cr and re.match(r"DEP TFR \d+ OF Mrs", d):
        return res("deposits", "Deposit", "Deposit matured", "Deposit", "sbi-maturity", "likely")
    if m := re.search(r"NEFT UTR NO:\s*(SBIN\d{12})", d):
        return res("own", "Own PNB account", "NEFT to PNB", "NEFT", "sbi-own-neft", "sure", ("neft", m[1]))
    if m := IMPS_SBI.search(d):
        ref, bank, acct, name, purpose = m.groups()
        name = nice(name)
        if not cr and bank == "PUNB":
            return res("own", "Own PNB account", f"IMPS to PNB · “{purpose}”", "IMPS", "sbi-own-imps", "sure", ("imps", ref))
        if not cr and "bhairav" in name.lower():
            return res("home", "Bhairav Residency", f"IMPS · “{purpose}”", "IMPS", "sbi-society", "likely")
        if not cr and name.lower().startswith("Kabir"):
            return res("family-out", name, f"IMPS · “{purpose}”", "IMPS", "sbi-family-out", "likely")
        if cr:
            cat = "borrowed" if purpose.lower() == "borrowed" else "from-family"
            return res(cat, name, f"IMPS · “{purpose}”", "IMPS", "sbi-imps-in", "likely")
        return res("people", name, f"IMPS · “{purpose}”", "IMPS", "sbi-imps-out", "guess")
    return res("other-credit" if cr else "people", "Unknown", d[:60], "Other", "sbi-unknown", "guess")


# ---------------------------------------------------------------- PNB
def classify_pnb(r, sbi_keys):
    s = join_wrapped(r["desc"])
    cr = r["type"] == "CR"

    def res(category, who, note, channel, rule, conf, key=None, via=""):
        return dict(category=category, who=who, note=note, channel=channel, rule=rule, conf=conf, key=key, via=via, text=s)

    if s.startswith("UPI/"):
        f = s.split("/")
        name = nice(f[3]) if len(f) > 3 else "?"
        via = f[4] if len(f) > 4 else ""
        vpa = f[5].replace(" ", "") if len(f) > 5 else ""
        if m := rules.match_merchant(name, vpa):
            rule, cat, label, conf = m
            if cr and cat != "own" and rules.REFUND_FROM.search(f"{name} {vpa}".lower()):
                return res("refunds", label, "Refund / cashback", "UPI", "upi-refund:" + rule, "likely", via=via)
            if cr and cat != "own":
                cat = "received"   # a merchant-looking name paying *in* that isn't a known refund source
            return res(cat, label, "UPI payment" if not cr else "UPI in", "UPI", "upi:" + rule, conf, via=via)
        if cr:
            return res("received", name, "UPI in", "UPI", "upi-person-in", "guess", via=via)
        hay = f"{name} {vpa}".lower()
        if rules.ONLINE_CHECKOUT.search(hay):
            return res("online-shopping", name, "Online checkout", "UPI", "upi-gateway", "guess", via=via)
        if rules.SHOP_HANDLE.search(hay):
            return res("shops", name, "Shop QR / merchant handle", "UPI", "upi-shop-handle", "guess", via=via)
        return res("people", name, "UPI to a person", "UPI", "upi-person", "guess", via=via)

    if m := re.match(r"IMPS-\s*IN/(\d+)/(\d+)/(.*)", s):
        ref, _, sender = m.groups()
        if ("imps", ref) in sbi_keys:
            return res("own", "Own SBI account", "IMPS from SBI", "IMPS", "pnb-own-imps", "sure", ("imps", ref))
        if "WISE" in sender.upper():
            return res("abroad", "Wise Pay", "International transfer (Wise)", "IMPS", "pnb-wise", "likely")
        return res("received", nice(sender), "IMPS in", "IMPS", "pnb-imps-in", "guess")
    if m := re.search(r"NEFT_IN:.*?(SBIN\d{12})", s):
        key = ("neft", m[1])
        if key in sbi_keys:
            return res("own", "Own SBI account", "NEFT from SBI", "NEFT", "pnb-own-neft", "sure", key)
        return res("received", "NEFT", "NEFT in", "NEFT", "pnb-neft-in", "guess")
    if s.startswith("ATM WDR"):
        loc = re.sub(r"^ATM WDR\s+\d+\s*", "", s)
        return res("cash", title_loc(loc), "Cash from ATM", "ATM", "pnb-atm", "sure")
    if s.startswith(("SMS CHRG", "ATM ANN")):
        return res("fees", "PNB", "SMS charge" if s.startswith("SMS") else "Debit-card annual fee", "Bank", "pnb-fee", "sure")
    if "Int.Pd" in s:
        t = re.sub(r"-\s+", "-", s)
        a, b = re.findall(r"\d{2}-\d{2}-\d{4}", t)[:2]
        return res("interest", "PNB", f"Interest {a[:5]} → {b[:5]}", "Bank", "pnb-interest", "sure")
    if s.startswith("RCRADJ"):
        return res("other-credit", "PNB", "Bank adjustment (RCRADJ) — purpose unclear", "Bank", "pnb-rcradj", "guess")
    return res("other-credit" if cr else "people", "Unknown", s[:60], "Other", "pnb-unknown", "guess")


def load_overrides():
    """tools/overrides.json: {"Tara": {"category": "groceries", "label": "Vegetable vendor"}} -- you know who these are, we don't."""
    path = Path(__file__).with_name("overrides.json")
    ov = json.loads(path.read_text()) if path.exists() else {}
    ov = {k.lower(): (v if isinstance(v, list) else [v]) for k, v in ov.items() if not k.startswith("_")}   # one rule, or a list of them
    bad = [k for k, v in ov.items() if any(o.get("category") not in rules.CATEGORIES for o in v)]
    if bad:
        sys.exit(f"overrides.json: unknown category for {bad}; use one of {sorted(rules.CATEGORIES)}")
    return ov


def apply_override(c, overrides):
    """A rule can name a payee ("Boman M"), and optionally "ref": the last digits of one UPI reference, to fix a single payment."""
    for o in overrides.get(c["who"].lower(), []):
        if o.get("ref") and not any(part.endswith(o["ref"]) for part in c.get("text", "").split("/")):
            continue
        c.update(category=o["category"], who=o.get("label", c["who"]), rule="override", conf="sure")
        if o.get("note"):
            c["note"] = o["note"]
        break
    return c


P2P = {"people", "received", "family-out", "from-family", "borrowed", "abroad"}


def load_people():
    """tools/people.json -> ({lowercase label: canonical person}, {group: [people]})"""
    path = Path(__file__).with_name("people.json")
    ppl = json.loads(path.read_text()) if path.exists() else {}
    alias = {a.lower(): name for name, labels in ppl.get("aliases", {}).items() for a in [name, *labels]}
    return alias, ppl.get("groups", {})


def net_parties(txns, alias, groups):
    """Net out money that went back and forth with the same person.

    Who is "the same person": the people.json alias if there is one, else the bank-truncated name plus the payee's bank
    (so two 'Yashvi's at different banks stay apart). Per person, rows are walked oldest-first; a payment in one direction
    settles the oldest still-open amount in the other (FIFO), and whatever is left open is that person's net flow.
    Each row gets `net` = the part of it that is still open (0 if fully cancelled); everything that isn't person-to-person
    keeps net == amount. Money is only cancelled, never invented: sum(in) - sum(out) is the same before and after.
    """
    by = {}
    for t in txns:                       # chronological
        if t["category"] in P2P:
            name = alias.get(t["who"].lower())
            t["party"] = name or t["who"]
            t["group"] = next((g for g, members in groups.items() if t["party"] in members), None)
            t["net"] = 0.0
            by.setdefault(name or f"{t['who'].lower()}|{t['via']}", []).append(t)
    parties, gi = [], Counter()
    for rows in by.values():
        open_ = []                       # [[txn, remaining]], always all one direction
        for t in rows:
            rem = Decimal(str(t["amount"])) - Decimal(str(t.get("ac", 0)))
            gi[t["dir"]] += rem
            while rem and open_ and open_[0][0]["dir"] != t["dir"]:
                take = min(rem, open_[0][1])
                open_[0][1] -= take
                rem -= take
                if not open_[0][1]:
                    open_.pop(0)
            if rem:
                open_.append([t, rem])
        for t, left in open_:
            t["net"] = f2(left)
        tin = sum(Decimal(str(t["amount"])) - Decimal(str(t.get("ac", 0))) for t in rows if t["dir"] == "in")
        tout = sum(Decimal(str(t["amount"])) - Decimal(str(t.get("ac", 0))) for t in rows if t["dir"] == "out")
        if tin and tout:
            parties.append({"name": rows[0]["party"], "in": f2(tin), "out": f2(tout), "net": f2(tin - tout),
                            "n_in": sum(t["dir"] == "in" for t in rows), "n_out": sum(t["dir"] == "out" for t in rows)})
    net_in = sum(Decimal(str(t["net"])) for t in txns if t["category"] in P2P and t["dir"] == "in")
    net_out = sum(Decimal(str(t["net"])) for t in txns if t["category"] in P2P and t["dir"] == "out")
    parties.sort(key=lambda p: -min(p["in"], p["out"]))
    return parties, {"gross_in": f2(gi["in"]), "gross_out": f2(gi["out"]), "net_in": f2(net_in), "net_out": f2(net_out),
                     "cancelled": f2(gi["in"] - net_in)}


def apply_passthrough(txns, check):
    """tools/passthrough.json: something other people paid for (the AC). Her payment and the money sent to cover it are
    re-filed under that category with flow "pass", so they cancel instead of inflating income and expenses. A credit that
    was only partly for it ("part") stays income for the rest and carries `ac` = the earmarked rupees."""
    path = Path(__file__).with_name("passthrough.json")
    cfg = {k: v for k, v in (json.loads(path.read_text()) if path.exists() else {}).items() if not k.startswith("_")}
    out = {}
    for slug, spec in cfg.items():
        if rules.CATEGORIES.get(slug, ("", "", ""))[2] != "pass":
            sys.exit(f"passthrough.json: '{slug}' must be a category with flow 'pass' in tools/rules.py")
        label = rules.CATEGORIES[slug][0]

        def find(m):
            hits = [t for t in txns if t["date"] == m["date"] and t["who"].lower().startswith(m["who"].lower())
                    and abs(t["amount"] - float(m["amount"])) < 0.005 and t["flow"] != "pass"
                    and ("ids" not in m or t["id"] in m["ids"])]
            want = len(m["ids"]) if "ids" in m else int(m.get("count", 1))
            if len(hits) != want:
                sys.exit(f"passthrough.json: {m} matched {len(hits)} rows, need exactly {want}")
            return hits

        def refile(t, why):
            t.update(category=slug, flow="pass", rule="passthrough:" + slug, conf="sure", note=f"{t['note']} · {why}")

        paid = funded = Decimal(0)
        for m in spec.get("pays", []):
            for t in find(m):
                refile(t, spec.get("pay_note", "paid for by her children"))
                paid += Decimal(str(t["amount"]))
        for m in spec.get("funds", []):
            for t in find(m):
                part = Decimal(str(m.get("part", t["amount"])))
                if part >= Decimal(str(t["amount"])):
                    refile(t, spec.get("fund_note", "sent to cover it"))
                else:
                    t["ac"] = f2(part)
                    t["note"] += f" · {rs_(part)} of it was for the {slug.upper()}"
                funded += part
        out[slug] = {"label": label, "short": spec.get("short", label), "paid": f2(paid), "funded": f2(funded)}
        if paid == funded:
            why = "they cancel"
        elif funded > paid:
            why = f"₹{funded - paid:,.0f} more was sent than payments found: it is still in her accounts or went on payments not yet listed under 'pays' in tools/passthrough.json"
        else:
            why = f"₹{paid - funded:,.0f} of the payments has no money sent to cover it: check 'funds' in tools/passthrough.json"
        check(paid == funded, f"{label}: ₹{paid:,.0f} paid, ₹{funded:,.0f} sent to cover it: left out of income and expenses", why, warn=True)
    return out


def apply_own_accounts(txns, check):
    """tools/own_accounts.json: UPI to / from another bank account of her own. The statement shows only a name and the payee's bank, so the
    rows look like a person. Both directions are filed as moves between her own accounts, so they count as neither income nor spending."""
    path = Path(__file__).with_name("own_accounts.json")
    cfg = {k: v for k, v in (json.loads(path.read_text()) if path.exists() else {}).items() if not k.startswith("_")}
    out = {}
    for slug, spec in cfg.items():
        hits = [t for t in txns if t["who"].lower() == spec["who"].lower() and t.get("via", "").upper() == spec["via"].upper() and t["category"] in P2P]
        for t in hits:
            t.update(category="own", flow="own", who=spec["label"], rule="own-account:" + slug, conf="sure",
                     note=f"{t['note']} · her own account, not a person")
        tin = sum((Decimal(str(t["amount"])) for t in hits if t["dir"] == "in"), Decimal(0))
        tout = sum((Decimal(str(t["amount"])) for t in hits if t["dir"] == "out"), Decimal(0))
        out[slug] = {"label": spec["label"], "in": f2(tin), "out": f2(tout), "n_in": sum(t["dir"] == "in" for t in hits), "n_out": sum(t["dir"] == "out" for t in hits)}
        check(bool(hits), f"{spec['label']}: {len(hits)} UPI rows are her own account, not a person (₹{tin:,.0f} in, ₹{tout:,.0f} out): left out as own-account moves",
              f"payee bank code {spec['via']}" if hits else "no row matched tools/own_accounts.json", warn=not hits)
    return out


def apply_trips(txns, check):
    """tools/trips.json: cash taken out at ATMs in a place she travelled to. Sets `trip` (slug) and `place` on those rows and
    returns a summary per trip: total, towns, and the separate visits (rows closer than gap_days apart are one visit)."""
    path = Path(__file__).with_name("trips.json")
    cfg = {k: v for k, v in (json.loads(path.read_text()) if path.exists() else {}).items() if not k.startswith("_")}
    out = {}
    for slug, spec in cfg.items():
        hits = []
        for t in txns:
            if t["category"] != spec["category"] or t["dir"] != "out":
                continue
            text = t["raw"].upper()
            town = next((name for key, name in spec["places"].items() if key in text), None)
            if town:
                t["trip"], t["place"] = slug, town
                hits.append(t)
        visits = []
        for t in hits:
            d = date.fromisoformat(t["date"])
            if visits and (d - visits[-1]["_last"]).days <= spec.get("gap_days", 7):
                v = visits[-1]
            else:
                v = {"from": t["date"], "to": t["date"], "total": Decimal(0), "n": 0, "towns": [], "_last": d}
                visits.append(v)
            v["to"], v["_last"] = t["date"], d
            v["total"] += Decimal(str(t["amount"])); v["n"] += 1
            if t["place"] not in v["towns"]:
                v["towns"].append(t["place"])
        total = sum((Decimal(str(t["amount"])) for t in hits), Decimal(0))
        out[slug] = {"label": spec["label"], "total": f2(total), "n": len(hits),
                     "visits": [{k: (f2(v[k]) if k == "total" else v[k]) for k in ("from", "to", "total", "n", "towns")} for v in visits]}
        where = "; ".join(f"{K_dm(v['from'], v['to'])} ₹{v['total']:,.0f} ({', '.join(v['towns'])})" for v in visits)
        check(bool(hits), f"{spec['label']}: {len(hits)} ATM withdrawals, ₹{total:,.0f}", where or "no ATM text matched tools/trips.json", warn=not hits)
    return out


def K_dm(a, b):
    mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    f = lambda iso: f"{int(iso[8:])} {mon[int(iso[5:7]) - 1]}"
    return f(a) if a == b else f"{f(a)} – {f(b)}"


def rs_(d):
    return f"₹{d:,.0f}"


def analyse_savings(txns):
    """Split each matured deposit into principal and interest.

    The bank prints one credit ("deposit matured"). If a smaller new deposit follows within 14 days, the principal was
    re-invested and the difference is interest that was NOT rolled over: it is income, and the deposit stays savings.
    Otherwise the whole credit is counted as principal (interest unknown) unless tools/savings.json says better.
    Sets `interest` on each maturity row; returns the summary the site shows.
    """
    path = Path(__file__).with_name("savings.json")
    cfg = json.loads(path.read_text()).get("interest", {}) if path.exists() else {}
    fds = [t for t in txns if t["rule"] == "sbi-fd"]
    used, events = set(), []
    for m in (t for t in txns if t["rule"] == "sbi-maturity"):
        again = next((f for f in fds if f["id"] not in used and 0 <= (date.fromisoformat(f["date"]) - date.fromisoformat(m["date"])).days <= 14
                      and f["amount"] < m["amount"]), None)
        if m["date"] in cfg:
            interest, basis = float(cfg[m["date"]]), "interest set in tools/savings.json"
        elif again:
            interest, basis = f2(Decimal(str(m["amount"])) - Decimal(str(again["amount"]))), "principal re-invested without the interest"
            used.add(again["id"])
        else:
            interest, basis = 0.0, "no re-investment found: counted as all principal (interest unknown)"
        m["interest"] = interest
        events.append({"id": m["id"], "date": m["date"], "amount": m["amount"], "interest": interest, "principal": f2(Decimal(str(m["amount"])) - Decimal(str(interest))),
                       "basis": basis, "known": bool(again) or m["date"] in cfg,
                       "reinvested": {"id": again["id"], "date": again["date"], "amount": again["amount"]} if again else None})
    rd = [t for t in txns if t["rule"] == "sbi-rd"]
    put = sum(t["amount"] for t in txns if t["flow"] == "saving" and t["dir"] == "out")
    back = sum(e["principal"] for e in events)
    # Saving THIS YEAR is fresh money going in (the RD). A matured FD that goes straight back in is old savings staying put,
    # not new saving; whatever comes out and isn't re-invested (principal, plus interest taken as income) shrinks the old pile.
    rolled = sum(Decimal(str(e["reinvested"]["amount"])) for e in events if e["reinvested"])
    interest = sum(Decimal(str(e["interest"])) for e in events)
    old_out = Decimal(str(back)) - rolled
    return {"events": events,
            "rd": {"n": len(rd), "total": f2(sum(Decimal(str(t["amount"])) for t in rd)), "per": rd[0]["amount"] if rd else 0},
            "fd_today": f2(sum(Decimal(str(t["amount"])) for t in fds)),
            "interest": f2(interest),
            "saved_this_year": f2(Decimal(str(put)) - rolled),          # fresh deposits: the RD
            "rolled_over": f2(rolled),                                    # old deposit principal put straight back in
            "old_principal_out": f2(old_out),                             # old principal taken out and not re-invested
            "old_drawn": f2(old_out + interest),                          # how far the old pile fell (principal out + interest taken)
            "put_away": f2(put), "principal_back": f2(back), "net_added": f2(Decimal(str(put)) - Decimal(str(back)))}


def raw_view(bank, row, text):
    if bank == "PNB" and text.startswith("UPI/"):
        f = text.split("/")
        return "/".join(scrub(p) for p in f[:5]) + "/…"
    return scrub(text)


# ---------------------------------------------------------------- stitching + checks
def chain_gaps(rows):
    """Walk oldest->newest; where balance[n-1] ± amount[n] != balance[n], statement rows are missing."""
    gaps = []
    for a, b in zip(rows, rows[1:]):
        expect = a["balance"] + (b["amount"] if b["type"] == "CR" else -b["amount"])
        if expect != b["balance"]:
            gaps.append({"after": a["date"], "before": b["date"], "net": b["balance"] - expect})
    return gaps


def fill_gaps(txns, gaps, check):
    """PNB ONE caps an export at 500 rows. The balance still tells what happened in the hole: net = credits - debits. SBI→PNB transfers
    that landed inside it are real credits, so they are put back (paired with their SBI debit); what is left is money that went out.
    One line, category "gap", for that outflow. Its amount is exact; what it was spent on is not known."""
    for n, g in enumerate(gaps, 1):
        lo, hi = g["after"].isoformat(), g["before"].isoformat()
        day = (g["after"] + timedelta(days=1)).isoformat()
        credits = Decimal(0)
        for t in [t for t in txns if t["bank"] == "SBI" and t["category"] == "own" and t["dir"] == "out" and not t["pair"] and lo <= t["date"] <= hi]:
            c = dict(t, id=f"G{n:02d}c{int(t['id'][1:])}", bank="PNB", dir="in", date=day, who="Own SBI account", balance=None, pair=t["id"], rule="gap-fill",
                     note="Credit that fell inside the missing PNB week: put back from the SBI debit", raw="Not on the PNB statement: restored from the SBI side", channel="IMPS")
            t["pair"] = c["id"]
            txns.append(c)
            credits += Decimal(str(t["amount"]))
        out = credits - Decimal(str(g["net"]))
        if out <= 0:
            continue
        txns.append({"id": f"G{n:02d}", "date": day, "bank": "PNB", "dir": "out", "amount": f2(out), "balance": None, "category": "gap", "flow": FLOW["gap"],
                     "who": f"Missing week, {g['after']:%d %b} – {g['before']:%d %b}", "channel": "", "via": "", "rule": "gap-fill", "conf": "likely", "pair": None, "party": None,
                     "group": None, "net": f2(out), "_key": None,
                     "note": f"PNB's export skips these days. The balance fell by ₹{-g['net']:,.2f} and ₹{credits:,.0f} came in from SBI, so ₹{out:,.2f} went out: what on is not known",
                     "raw": "Not on the PNB statement: worked out from the balance before and after"})
        check(False, f"PNB missing week {g['after']:%d %b} – {g['before']:%d %b}: ₹{out:,.2f} counted as one expense line (not on the statement)",
              "worked out from the balance; export 1–8 Jul on its own from PNB to replace it with the real rows", warn=True)
    txns.sort(key=lambda t: (t["date"], t["id"][0] != "S", t["id"]))


def opening_balance(first):
    return first["balance"] + (-first["amount"] if first["type"] == "CR" else first["amount"])


def load(pdf_dir):
    sbi_files, pnb_files = [], []
    for p in sorted(pdf_dir.glob("*.pdf")):
        bank = extract.detect_bank(p)
        if bank == "SBI":
            sbi_files.append(p)
        elif bank == "PNB":
            pnb_files.append(p)
        else:
            print(f"  skipped {p.name}: not recognised as SBI or PNB")
    if len(sbi_files) != 1 or not pnb_files:
        sys.exit(f"need exactly one SBI statement and at least one PNB statement, found {len(sbi_files)} / {len(pnb_files)}")
    return sbi_files[0], pnb_files


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf-dir", default=str(ROOT))
    ap.add_argument("--mask-people", action="store_true", help="replace names of private individuals with 'Person N'")
    args = ap.parse_args()

    sbi_path, pnb_paths = load(Path(args.pdf_dir))
    global HOLDER_RE
    words = [w for w in extract.holder_name(pnb_paths[0]).split() if len(w) >= 4]

    def stem(w):   # banks cut a name at a fixed width (a long first name arrives with its last letters missing): match every cut from 6 letters up
        if len(w) < 7:
            return re.escape(w)
        return re.escape(w[:6]) + "".join("(?:" + re.escape(c) for c in w[6:]) + ")?" * len(w[6:])
    HOLDER_RE = re.compile(r"(?:(?:%s)\b\s*)+" % "|".join(map(stem, words)), re.I) if words else None
    checks = []

    def check(ok, label, detail="", warn=False):
        status = "ok" if ok else "warn" if warn else "fail"
        checks.append({"status": status, "label": label, "detail": detail})
        print(f"  {dict(ok='✔', warn='⚠', fail='✘')[status]} {label}" + (f"  — {detail}" if detail else ""))

    print("Reading statements")
    # ---- SBI: oldest first already; prove it against the bank's own summary
    sbi = extract.sbi_rows(sbi_path)
    sm = extract.sbi_summary(sbi_path)
    dr_total = sum(r["amount"] for r in sbi if r["type"] == "DR")
    cr_total = sum(r["amount"] for r in sbi if r["type"] == "CR")
    check(len(sbi) == sm["dr_count"] + sm["cr_count"], f"SBI: {len(sbi)} rows = {sm['dr_count']} debits + {sm['cr_count']} credits on the statement")
    check(dr_total == sm["debits"] and cr_total == sm["credits"], "SBI: debit and credit totals match the statement to the paisa",
          f"₹{dr_total:,.2f} out, ₹{cr_total:,.2f} in")
    sbi_open = sm["opening"]
    bal, breaks = sbi_open, 0
    for r in sbi:
        bal += r["amount"] if r["type"] == "CR" else -r["amount"]
        breaks += bal != r["balance"]
        bal = r["balance"]
    check(breaks == 0 and bal == sm["closing"], "SBI: running balance is unbroken from opening to closing", f"₹{sbi_open:,.2f} → ₹{bal:,.2f}")

    # ---- PNB: newest first, possibly several overlapping/adjacent exports
    pnb, seen = [], set()
    files = sorted((extract.pnb_rows(p) for p in pnb_paths), key=lambda rows: min(r["date"] for r in rows))
    for rows in files:
        earlier = set(seen)   # only drop rows already seen in a *previous* export: same-day repeats inside one file are real
        for r in reversed(rows):
            k = (r["date"], r["type"], r["amount"], r["balance"])
            seen.add(k)
            if k not in earlier:
                pnb.append(r)
    gaps = chain_gaps(pnb)
    check(True, f"PNB: {len(pnb)} rows from {len(files)} exports, {pnb[0]['date']:%d %b} → {pnb[-1]['date']:%d %b %Y}")
    for g in gaps:
        check(False, f"PNB: statement is missing rows between {g['after']:%d %b} and {g['before']:%d %b}",
              f"net ₹{g['net']:,.2f} moved in that window; PNB ONE caps an export at 500 rows. It is counted as one expense line below", warn=True)
    if not gaps:
        check(True, "PNB: running balance is unbroken")

    # ---- classify
    overrides = load_overrides()
    sbi_out = [apply_override(classify_sbi(r), overrides) for r in sbi]
    sbi_keys = {c["key"] for c in sbi_out if c["key"]}
    pnb_out = [apply_override(classify_pnb(r, sbi_keys), overrides) for r in pnb]

    txns = []
    for n, (r, c) in enumerate(zip(sbi, sbi_out), 1):
        txns.append(make_txn(f"S{n:03d}", r, c))
    for n, (r, c) in enumerate(zip(pnb, pnb_out), 1):
        txns.append(make_txn(f"P{n:03d}", r, c))

    # ---- pair own-account transfers (SBI debit <-> PNB credit) by IMPS ref / NEFT UTR
    keyed = {}
    for t, c in zip(txns, sbi_out + pnb_out):
        if c["key"]:
            keyed.setdefault(c["key"], []).append(t)
    paired = unpaired_in_gap = unpaired_other = 0
    for key, pair in keyed.items():
        if len(pair) == 2 and pair[0]["amount"] == pair[1]["amount"]:
            pair[0]["pair"], pair[1]["pair"] = pair[1]["id"], pair[0]["id"]
            paired += 1
        elif len(pair) == 1 and pair[0]["bank"] == "SBI":
            in_gap = any(g["after"].isoformat() <= pair[0]["date"] <= g["before"].isoformat() for g in gaps)
            unpaired_in_gap += in_gap
            unpaired_other += not in_gap
    sbi_own = sum(1 for t in txns if t["bank"] == "SBI" and t["category"] == "own")
    check(paired == sbi_own - unpaired_in_gap - unpaired_other, f"{paired} of {sbi_own} SBI→PNB transfers matched to a PNB credit by reference number",
          f"{unpaired_in_gap} fall inside the PNB gap" if unpaired_in_gap else "")
    check(unpaired_other == 0, "no SBI→PNB transfer is missing its PNB credit outside the gap", f"{unpaired_other} unmatched" if unpaired_other else "")

    for bank, rows_, opening in (("SBI", sbi, sbi_open), ("PNB", pnb, opening_balance(pnb[0]))):
        net = sum(r["amount"] if r["type"] == "CR" else -r["amount"] for r in rows_)
        hole = sum(g["net"] for g in gaps) if bank == "PNB" else 0
        check(opening + net + hole == rows_[-1]["balance"], f"{bank}: every rupee in minus every rupee out explains the change in balance",
              f"₹{opening:,.2f} → ₹{rows_[-1]['balance']:,.2f}" + (f", counting the ₹{hole:,.2f} gap" if hole else ""))

    txns.sort(key=lambda t: (t["date"], t["id"][0] != "S", t["id"]))   # chronological; SBI first within a day

    # ---- the rows PNB's export is missing: its spending shows up as one line, so it is in the totals instead of vanishing
    fill_gaps(txns, gaps, check)

    # ---- money that passed through her for something her children paid for (the AC)
    passthrough = apply_passthrough(txns, check)

    # ---- UPI to / from another bank account of her own (not a person)
    own_accounts = apply_own_accounts(txns, check)

    # ---- cash taken out while travelling (the Punjab trips)
    trips = apply_trips(txns, check)

    # ---- net out money that went both ways with the same person
    alias, groups = load_people()
    parties, netting = net_parties(txns, alias, groups)
    conserved = abs((netting["gross_in"] - netting["gross_out"]) - (netting["net_in"] - netting["net_out"])) < 0.005   # floats: compare with a tolerance
    check(conserved and abs(netting["cancelled"] - (netting["gross_out"] - netting["net_out"])) < 0.01,
          f"Back-and-forth with the same person is counted once: ₹{netting['cancelled']:,.0f} each way cancelled across {len(parties)} people",
          f"person-to-person: gross ₹{netting['gross_in']:,.0f} in / ₹{netting['gross_out']:,.0f} out → net ₹{netting['net_in']:,.0f} in / ₹{netting['net_out']:,.0f} out")

    # ---- savings: how much of what came back out of deposits was interest
    savings = analyse_savings(txns)
    for e in savings["events"]:
        check(e["known"], f"Deposit matured {e['date']}: ₹{e['amount']:,.0f} = ₹{e['principal']:,.0f} principal + ₹{e['interest']:,.0f} interest" if e["known"]
              else f"Deposit matured {e['date']}: ₹{e['amount']:,.0f} counted as all principal, interest unknown",
              e["basis"] + ("" if e["known"] else "; set it in tools/savings.json if you know it"), warn=True)

    check(True, f"Saved this year: ₹{savings['saved_this_year']:,.0f} (the RD); the old FD is not new saving",
          f"₹{savings['rolled_over']:,.0f} re-invested; old savings fell by ₹{savings['old_drawn']:,.0f} (₹{savings['old_principal_out']:,.0f} principal taken out, ₹{savings['interest']:,.0f} interest taken as income)")

    # ---- who is a private individual? (for --mask-people)
    if args.mask_people:
        people = sorted({t["who"] for t in txns if t["category"] in P2P} | {t["party"] for t in txns if t["party"]})
        alias = {n: f"Person {i:02d}" for i, n in enumerate(people, 1)}
        for t in txns:
            t["who"] = alias.get(t["who"], t["who"])
            t["party"] = alias.get(t["party"], t["party"])
        for p in parties:
            p["name"] = alias.get(p["name"], p["name"])
        groups = {g: [alias.get(m, m) for m in members] for g, members in groups.items()}
        print(f"  masked {len(alias)} personal names")

    totals = Counter()
    for t in txns:
        totals[(FLOW[t["category"]], t["dir"])] += Decimal(str(t["amount"]))
    ncat = Counter(t["conf"] for t in txns)
    print(f"  confidence: {ncat['sure']} sure · {ncat['likely']} likely · {ncat['guess']} guess")

    data = {
        "meta": {
            "title": "Mom's expenditures 2026",
            "from": txns[0]["date"], "to": txns[-1]["date"],
            "accounts": {
                "SBI": {"label": "Income account", "opening": f2(sbi_open), "closing": f2(sbi[-1]["balance"])},
                "PNB": {"label": "Spending account", "opening": f2(opening_balance(pnb[0])), "closing": f2(pnb[-1]["balance"])},
            },
            "gaps": [{"bank": "PNB", "after": g["after"].isoformat(), "before": g["before"].isoformat(), "net": f2(g["net"])} for g in gaps],
            "checks": checks,
            "netting": netting, "parties": parties, "groups": groups, "savings": savings, "passthrough": passthrough, "trips": trips, "own_accounts": own_accounts,
            "masked": args.mask_people,
        },
        "categories": {slug: {"label": l, "emoji": e, "flow": fl} for slug, (l, e, fl) in rules.CATEGORIES.items()},
        "transactions": txns,
    }
    write_outputs(data)
    print(f"\nWrote {len(txns)} transactions → {OUT.relative_to(ROOT)}/")
    sys.exit(1 if any(c["status"] == "fail" for c in checks) else 0)


def make_txn(tid, r, c):
    return {
        "id": tid, "date": r["date"].isoformat(), "bank": r["bank"], "dir": "in" if r["type"] == "CR" else "out",
        "amount": f2(r["amount"]), "balance": f2(r["balance"]),
        "category": c["category"], "flow": FLOW[c["category"]], "who": c["who"], "note": c["note"],
        "channel": c["channel"], "via": c.get("via", ""), "raw": raw_view(r["bank"], r, c.get("text", r["desc"])),
        "rule": c["rule"], "conf": c["conf"], "pair": None, "party": None, "group": None, "net": f2(r["amount"]), "_key": c["key"],
    }


def write_outputs(data):
    OUT.mkdir(parents=True, exist_ok=True)
    for t in data["transactions"]:
        t.pop("_key", None)
    blob = json.dumps(data, ensure_ascii=False, indent=1)
    (OUT / "data.json").write_text(blob + "\n")
    (OUT / "data.js").write_text("window.MUMMY = " + json.dumps(data, ensure_ascii=False) + ";\n")   # lets index.html open from disk
    cols = ["date", "bank", "dir", "amount", "net", "flow", "category", "who", "party", "group", "ac", "interest", "trip", "place", "note", "channel", "conf", "balance"]
    with open(OUT / "transactions.csv", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(cols)
        for t in data["transactions"]:
            w.writerow([t.get(c, "") for c in cols])


if __name__ == "__main__":
    main()
