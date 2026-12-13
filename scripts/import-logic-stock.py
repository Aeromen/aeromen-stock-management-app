"""
Convert a Logic ERP "Current Stock Account Item Wise" Excel export into src/data/logic-stock.json.

Usage (from the aeromen-app folder):
    python scripts/import-logic-stock.py "C:\\path\\to\\Aeromen Ready Stock Item Wise.xlsx"

This is a stop-gap for the UI phase. Later the backend will pull the same report from Logic.
"""
import json
import re
import sys
from pathlib import Path

import openpyxl

SLEEVES = {"F/S", "H/S", "C/C", "B/D"}
SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"]


def parse_name(name: str):
    """'2978 A F/S CHECKS' -> article 2978, shade A, sleeve F/S, fabric CHECKS."""
    parts = name.split()
    article = parts[0] if parts else name
    rest = parts[1:]
    shade = ""
    if rest and rest[0] not in SLEEVES and len(rest[0]) <= 3:
        shade, rest = rest[0], rest[1:]
    sleeve = next((p for p in rest if p in SLEEVES), "")
    fabric = " ".join(p for p in rest if p != sleeve)
    return article, shade, sleeve, fabric


def main(xlsx: str):
    wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    title = next((str(r[0]) for r in rows[:3] if r and r[0]), "")
    header_i = next(i for i, r in enumerate(rows) if r and r[0] == "SNO.")
    head = [str(h).strip() if h else "" for h in rows[header_i]]
    col = {h: i for i, h in enumerate(head)}

    items = []
    for r in rows[header_i + 1:]:
        code = r[col["ITEM CODE"]]
        if not code:
            continue  # grand totals / blank lines
        name = str(r[col["ITEM NAME"]]).strip()
        article, shade, sleeve, fabric = parse_name(name)
        rate = r[col["RATE-1"]] or 0
        items.append([
            str(code).strip(),                       # 0 barcode / item code
            name,                                    # 1 item name
            str(r[col["PACK / SIZE"]] or "").strip(),  # 2 size
            str(r[col["GODOWN NAME"]] or "").strip(),  # 3 godown
            int(r[col["CLOSING STOCK-1"]] or 0),     # 4 closing stock (pcs)
            float(rate),                             # 5 rate
            article, shade, sleeve, fabric,          # 6-9 parsed from the name
        ])

    period = re.search(r"From (.+)$", title)
    out = {
        "source": Path(xlsx).name,
        "report": title,
        "period": period.group(1) if period else "",
        "columns": ["barcode", "name", "size", "godown", "qty", "rate", "article", "shade", "sleeve", "fabric"],
        "items": items,
    }
    dest = Path(__file__).resolve().parent.parent / "src" / "data" / "logic-stock.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total = sum(i[4] for i in items)
    print(f"{len(items)} items, {total} pcs -> {dest}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
