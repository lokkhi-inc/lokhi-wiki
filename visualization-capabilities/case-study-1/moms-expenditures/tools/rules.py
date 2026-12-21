"""Categorisation rules. This is the file to edit when a transaction lands in the wrong bucket.

Every transaction records which rule fired (`rule`) and how sure we are (`conf`):
  sure   - the bank's own wording says what it is (ATM, SMS charge, pension credit, ...)
  likely - a well-known merchant, or a pattern that is almost always what we think
  guess  - heuristic on the UPI handle (shop-QR vs person). Wrong sometimes; shown as such in the UI.

UPI rows only give a bank-truncated 8-char name plus the payee's UPI handle, so merchant rules
match on "name + handle" together (e.g. handle `bigbasket.payu@...` beats the name "Innovati").
"""
import re

# slug -> (label, emoji, flow)
#   flow: income | expense | saving | own | pass   (own = moved between her own accounts; pass = paid for by someone else; neither is ever counted)
CATEGORIES = {
    # --- money in
    "pension":          ("Pension",                 "💰", "income"),
    "from-family":      ("From family",             "💌", "income"),
    "borrowed":         ("Borrowed",                "🤲", "income"),
    "received":         ("Received from people",    "📥", "income"),
    "refunds":          ("Refunds & cashback",      "↩️", "income"),
    "interest":         ("Interest",                "🌱", "income"),
    "tax-refund":       ("Income-tax refund",       "🧾", "income"),
    "abroad":           ("From abroad (Wise)",      "🌍", "income"),
    "other-credit":     ("Other credits",           "❔", "income"),
    # --- money out
    "online-shopping":  ("Online shopping",         "📦", "expense"),
    "clothes":          ("Clothes & shoes",         "👗", "expense"),
    "groceries":        ("Groceries & milk",        "🥛", "expense"),
    "food":             ("Eating out & delivery",   "🍕", "expense"),
    "bills":            ("Bills & recharges",       "💡", "expense"),
    "travel":           ("Travel",                  "🚆", "expense"),
    "learning":         ("Learning",                "📚", "expense"),
    "health":           ("Health",                  "💊", "expense"),
    "astro":            ("Astro & spiritual apps",  "🔮", "expense"),
    "apps":             ("Apps & subscriptions",    "📱", "expense"),
    "home":             ("Home & society",          "🏠", "expense"),
    "shops":            ("Shops (QR payments)",     "🏪", "expense"),
    "people":           ("Sent to people",          "🤝", "expense"),
    "family-out":       ("Sent to family",          "👪", "expense"),
    "cash":             ("Cash from ATMs",          "💵", "expense"),
    "fees":             ("Bank charges",            "🏦", "expense"),
    "gap":              ("Missing week, not on the statement", "❓", "expense"),
    # --- savings (both directions)
    "deposits":         ("Deposits (RD / FD)",      "🐖", "saving"),
    # --- internal
    "own":              ("Between own accounts",    "🔁", "own"),
    # --- paid for by someone else: money in and out cancel, left out of income and expenses (tools/passthrough.json)
    "ac":               ("AC, paid by her children", "❄️", "pass"),
    "loan":             ("Loan to a relative, repaid", "🤝", "pass"),
    "seva":             ("Sewa & satsang, passed on", "🙏", "pass"),
}

# (rule id, regex on lowercase "name vpa", category, display label or None=use the bank's name[, confidence])
# First match wins, so specific rules sit above general ones.
MERCHANTS = [
    ("own-upi",        r"layalinderjeet|^inderjit",                                  "own",             "Own account",   "likely"),
    # her HDFC a/c ending 133 is the one SBI labels "Kabir"; here it shows up as a bare account-number handle
    ("family-acct",   r"00000000000000",                                            "family-out",      "Kabir"),
    # bills before apps/shops: Google Pay's bill-pay handle is "Google India Digital Services"
    ("gpay-bills",     r"gpay-utility|gpayrecharge|utilitypaytm",                    "bills",           "Bill pay (GPay/Paytm)"),
    ("jio",            r"jiomobil|jio prep",                                         "bills",           "Jio recharge"),
    ("gas",            r"mahanaga|mahagasupi",                                       "bills",           "Mahanagar Gas"),
    ("bpcl",           r"bpcl",                                                      "bills",           "BPCL"),
    ("uidai",          r"uidai",                                                     "bills",           "UIDAI (Aadhaar)"),
    # online shopping
    ("ekart",          r"ekart",                                                     "online-shopping", "Ekart"),
    ("flipkart",       r"flipkart",                                                  "online-shopping", "Flipkart"),
    ("meesho",         r"meesho",                                                    "online-shopping", "Meesho"),
    ("amazon-grocery", r"amazonpaygroce",                                            "groceries",       "Amazon Grocery"),
    ("amazon",         r"amazon|amzn",                                               "online-shopping", "Amazon"),
    ("snapdeal",       r"snapdeal",                                                  "online-shopping", "Snapdeal"),
    ("ajio",           r"ajio",                                                      "online-shopping", "Ajio"),
    ("courier",        r"delhiver|xpressbee|bluedart",                               "online-shopping", "Courier"),
    # groceries
    ("bigbasket",      r"bigbasket|bbnow|bb daily|bbdail|innovati",                  "groceries",       "BigBasket"),
    ("milk",           r"milkbask|sna milk|snamilk",                                 "groceries",       None),
    ("quick-commerce", r"zepto|blinkit|jiomart|dmart",                               "groceries",       None),
    ("reliance",       r"reliance|jpsl\.",                                           "groceries",       "Reliance"),
    # food
    ("zomato",         r"zomato",                                                    "food",            "Zomato"),
    ("swiggy",         r"swiggy",                                                    "food",            "Swiggy"),
    ("food-other",     r"domino|cake|cuisine|magicpin|samast t|pizza|burger|cafe|restaurant", "food",   None),
    # clothes
    ("zudio",          r"zudio|trent",                                               "clothes",         "Zudio"),
    ("clothes",        r"shoe ?l|shoe ?k|fashion|demifine|dfashion|mab\.",           "clothes",         None),
    # travel (the forex agent is one 47k payment: easy to see in the raw table)
    ("rail",           r"irctc|railsbi|iruts|indian r",                              "travel",          "Indian Railways / IRCTC"),
    ("uber",           r"uber",                                                      "travel",          "Uber"),
    ("metro",          r"dmrc|delhi me",                                             "travel",          "Delhi Metro"),
    ("forex",          r"forex|pako",                                                "travel",          "Forex agent"),
    # learning / health / astro / apps / home
    ("classplus",      r"bunch ?mi|bunchmicro|my learn",                             "learning",        "Classplus (Bunch Micro)"),
    ("doctor-handle", r"drsidrah",                                                  "health",          None,            "guess"),
    ("health",         r"medika|apollo|1mg|pharm|netmed|hospital|clinic|doctor|drveda|diagnos|dental", "health", None),
    ("astro",          r"astro|maskyeti",                                            "astro",           None),
    ("apps",           r"playstore|google p|tagmango|creatorlab|google i",           "apps",            None),
    ("society",        r"bhairav",                                                   "home",            "Bhairav Residency"),
    ("mrdiy",          r"mr ?diy",                                                   "home",            "MR DIY"),
]

# For UPI payments to something the rules above don't know: guess shop vs person from the handle.
# A registered business QR or payment gateway: the UPI handle says so even when the name column looks like a person.
# (The text searched is "<name> <handle>", so a handle that starts a pattern needs \b, not ^.)
SHOP_HANDLE = re.compile(
    r"paytmqr|\bq\d{8,10}@|bharatpe|vyapar|paytm[.\-][sd]?\d|gpay-\d|\bpqr\.|boim|sbibhim|getepay|\b\d{10}m@|pinelabs|"
    r"\.payu|\.esbz|\.easeb|easebuzz|razorpay|\.rzp|cf\.|\.billdesk|mab\.")
ONLINE_CHECKOUT = re.compile(r"\.payu|\.esbz|easebuzz|razorpay|\.rzp|cf\.")

# who counts as "a refund" when money comes IN from a known merchant
REFUND_FROM = re.compile(r"flipkart|zomato|ajio|google|meesho|payu|bb daily|bigbasket|Dev|dslr|paytm pa|npci|amazon|snapdeal|swiggy|ekart")


def match_merchant(name, vpa):
    """-> (rule id, category, label, confidence) or None."""
    hay = f"{name} {vpa}".lower()
    for rule, pat, cat, label, *conf in MERCHANTS:
        if re.search(pat, hay):
            return rule, cat, label or name, (conf or ["likely"])[0]
    return None
