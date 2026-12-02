"""Build data/gurgaon-seed.json from the Gurgaon November 2026 Agmarknet report (district weighted averages).

Usage: python3 scripts/build-gurgaon-seed.py [path/to/report.csv]
Prices stay in Rs/Quintal exactly as published. Nothing is estimated, filled in or converted here.
"""
import csv, json, pathlib, sys
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data' / 'source' / 'gurgaon-nov-2026.csv'
OUT = ROOT / 'data' / 'gurgaon-seed.json'

# Mirrors commodities.mjs so the seed and the API agree on keys.
ALIASES = {
    'bhindi(ladies finger)': 'okra', 'cucumbar(kheera)': 'cucumber', 'raddish': 'radish',
    'green chilli': 'green chili', 'pea pod/pea cod/हरी मटर': 'green peas', 'peas wet': 'green peas',
    'methi(leaves)': 'fenugreek leaves', 'ginger(green)': 'ginger',
}
def key(name): n = ' '.join(name.strip().lower().split()); return ALIASES.get(n, n)

rows, seen, skipped = {}, set(), 0
with open(SRC, encoding='utf-8-sig', newline='') as f:
    reader = csv.reader(f)
    next(reader)                      # report title line
    header = next(reader)
    assert header[0] == 'State/UT' and header[3] == 'Commodity' and header[4] == 'Date', header
    for r in reader:
        if len(r) < 9 or r[0].strip() != 'Haryana' or r[1].strip().lower() != 'gurgaon':
            continue                  # footer notes / blank lines
        try:
            date = datetime.strptime(r[4].strip(), '%d-%m-%Y').date().isoformat()
            price, arrival = float(r[7]), (float(r[5]) if r[5].strip() else None)
        except ValueError:
            skipped += 1; continue
        if r[8].strip() != 'Rs./Quintal' or not price > 0:
            skipped += 1; continue
        k = key(r[3])
        if (k, date) in seen:
            skipped += 1; continue
        seen.add((k, date))
        rows.setdefault(k, {'commodity': r[3].strip(), 'records': []})['records'].append([date, price, arrival])

for v in rows.values(): v['records'].sort()
dates = sorted(d for v in rows.values() for d, *_ in v['records'])
out = {
    'meta': {'source': 'Agmarknet "All Type of Report (All Grades)" 01-Nov-2026 to 30-Nov-2026', 'file': SRC.name,
             'state': 'Haryana', 'district': 'Gurgaon', 'unit': 'Rs/Quintal', 'basis': 'district weighted-average modal price',
             'columns': ['date', 'modalPrice', 'arrivalMT'], 'from': dates[0], 'to': dates[-1], 'skipped': skipped},
    'district': rows,
}
OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'{sum(len(v["records"]) for v in rows.values())} records, {len(rows)} vegetables, skipped {skipped} -> {OUT}')
