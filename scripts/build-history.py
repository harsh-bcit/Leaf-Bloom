"""Extract the Gurgaon (Haryana) archive window from data/mandi_daily_2026.parquet.

Usage: python3 scripts/build-gurgaon-history.py
Needs: pip install pyarrow pandas
Writes data/gurgaon-history-2026.json, which the API serves as "Last Available" prices and chart history.
Prices stay exactly as published (Rs/Quintal); nothing is filled in or converted here.
"""
import hashlib, json, pathlib
import pandas as pd
import pyarrow.parquet as pq

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'data' / 'mandi_daily_2026.parquet'
OUT = ROOT / 'data' / 'gurgaon-history-2026.json'
WINDOW_DAYS = 30                                # the last 30 days plus the final reported day
NOT_PRODUCE = {'wheat', 'barley (jau)', 'mustard'}  # grains and oilseeds are not fruit or vegetables

df = pq.read_table(SRC).to_pandas()
g = df[(df.State.str.strip().str.lower() == 'haryana')
       & df.District.str.strip().str.lower().isin(['gurgaon', 'gurugram'])].copy()
g = g[~g.Commodity.str.strip().str.lower().isin(NOT_PRODUCE)]
g = g[g.Modal_Price.notna()]
g['Arrival_Date'] = pd.to_datetime(g.Arrival_Date)
last = g.Arrival_Date.max()
first = last - pd.Timedelta(days=WINDOW_DAYS)
g = g[(g.Arrival_Date >= first) & (g.Arrival_Date <= last)]
dupes = g.duplicated(['Market', 'Commodity', 'Variety', 'Grade', 'Arrival_Date']).sum()
g = g.drop_duplicates(['Market', 'Commodity', 'Variety', 'Grade', 'Arrival_Date'], keep='last')
g = g.sort_values(['Arrival_Date', 'Market', 'Commodity'])

def num(v):
    return None if pd.isna(v) else float(v)

rows = [[r.Market.strip(), r.Commodity.strip(), r.Variety.strip(), r.Grade.strip(),
         r.Arrival_Date.strftime('%Y-%m-%d'), num(r.Min_Price), num(r.Modal_Price), num(r.Max_Price)]
        for r in g.itertuples()]
meta = {
    'source': 'Agmarknet daily mandi prices 2026 (Hugging Face: DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026)',
    'file': SRC.name, 'sha256': hashlib.sha256(SRC.read_bytes()).hexdigest(),
    'state': 'Haryana', 'district': 'Gurgaon', 'unit': 'Rs/Quintal',
    'from': first.strftime('%Y-%m-%d'), 'to': last.strftime('%Y-%m-%d'),
    'columns': ['market', 'commodity', 'variety', 'grade', 'date', 'min', 'modal', 'max'],
    'rows': len(rows), 'duplicateRowsDropped': int(dupes),
}
OUT.write_text(json.dumps({'meta': meta, 'rows': rows}, separators=(',', ':'), ensure_ascii=False))
print(json.dumps(meta, indent=1))
