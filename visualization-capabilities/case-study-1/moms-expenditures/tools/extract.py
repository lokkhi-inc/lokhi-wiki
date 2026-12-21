"""Stage 1: bank-statement PDFs -> raw row dicts.

No categorising, no scrubbing: this just turns table cells into typed values and checks that
the numbers add up. Everything downstream (parse.py) works from these rows.

SBI  : 7 columns  Txn Date | Value Date | Description | Ref | Debit | Credit | Balance   (oldest first)
PNB  : 6 columns  Date | Instrument ID | Amount | Type DR/CR | Balance | Remarks        (newest first)
Both PDFs have ruled tables, so pdfplumber's table finder returns clean cells.
"""
import re
from datetime import datetime
from decimal import Decimal

import pdfplumber

DATE = re.compile(r"\d{2}/\d{2}/\d{4}")


def money(s):
    """'1,08,000.64' (Indian grouping) / '160.0' / '-' -> Decimal."""
    s = (s or "").strip().replace(",", "")
    return Decimal(0) if s in ("", "-") else Decimal(s)


def day(s):
    return datetime.strptime(s, "%d/%m/%Y").date()


def detect_bank(path):
    """Tell the two layouts apart from the IFSC printed on page 1."""
    with pdfplumber.open(path) as pdf:
        text = pdf.pages[0].extract_text() or ""
    if "SBIN0" in text:
        return "SBI"
    if "PUNB0" in text:
        return "PNB"
    return None


def holder_name(path):
    """Account holder as printed on the PNB header; parse.py scrubs it from every description."""
    with pdfplumber.open(path) as pdf:
        text = pdf.pages[0].extract_text() or ""
    m = re.search(r"Customer Name:\s*(.+)", text)
    return m[1].strip() if m else ""


def _table_rows(path):
    with pdfplumber.open(path) as pdf:
        for page_no, page in enumerate(pdf.pages, 1):
            for table in page.find_tables():
                for cells in table.extract():
                    yield page_no, [(c or "").strip() for c in cells]


def sbi_rows(path):
    rows = []
    for page_no, c in _table_rows(path):
        if len(c) != 7 or not DATE.fullmatch(c[0]):
            continue
        debit, credit = money(c[4]), money(c[5])
        rows.append({
            "bank": "SBI", "date": day(c[0]), "page": page_no,
            "desc": " ".join(c[2].split("\n")), "ref": c[3],
            "amount": debit or credit, "type": "DR" if debit else "CR",
            "balance": money(c[6]),
        })
    return rows


def sbi_summary(path):
    """The statement's own totals (last page) -- used to prove nothing was dropped."""
    with pdfplumber.open(path) as pdf:
        text = pdf.pages[-1].extract_text() or ""
    m = re.search(r"([\d,]+\.\d+)CR\s+(\d+)\s+(\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)CR", text)
    if not m:
        return None
    opening, dr_n, cr_n, debits, credits, closing = m.groups()
    return {"opening": money(opening), "dr_count": int(dr_n), "cr_count": int(cr_n),
            "debits": money(debits), "credits": money(credits), "closing": money(closing)}


def pnb_rows(path):
    rows = []
    for page_no, c in _table_rows(path):
        if len(c) != 6 or not DATE.fullmatch(c[0]):
            continue
        rows.append({
            "bank": "PNB", "date": day(c[0]), "page": page_no,
            "desc": c[5], "ref": c[1],  # desc keeps its "\n": the wrap point matters (see parse.py)
            "amount": money(c[2]), "type": c[3], "balance": money(c[4]),
        })
    return rows
