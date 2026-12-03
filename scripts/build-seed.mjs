// Build data/gurgaon-seed.json from Agmarknet "All Type of Report (All Grades)" CSVs (Gurgaon district weighted averages).
// Usage: node scripts/build-gurgaon-seed.mjs [report.csv ...]   (default: every .csv in data/source/)
// Prices stay in Rs/Quintal exactly as published. Nothing is estimated, filled in or converted here.
// Files may overlap; identical rows are merged, and conflicting rows stop the build instead of guessing.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { normalizeCommodity } from '../server/commodities.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'data', 'source');
const files = process.argv.length > 2 ? process.argv.slice(2)
  : readdirSync(srcDir).filter(f => f.endsWith('.csv')).sort().map(f => path.join(srcDir, f));

function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

const district = {};
let total = 0, duplicates = 0;
for (const file of files) {
  const rows = parseCsv(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const h = rows.findIndex(r => r[0] === 'State/UT');
  if (h < 0 || r0(rows[h]) !== 'State/UT|District|Commodity Group|Commodity|Date') throw new Error(`${file}: unexpected header`);
  for (const r of rows.slice(h + 1)) {
    if (r.length < 9 || r[0].trim() !== 'Haryana' || r[1].trim().toLowerCase() !== 'gurgaon') continue; // notes / blank lines
    const [, , group, commodity, dateText, arrivalText, , priceText, unit] = r;
    const m = dateText.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
    const price = Number(priceText);
    if (!m || unit.trim() !== 'Rs./Quintal' || !(price > 0)) throw new Error(`${file}: bad row ${r.join(',')}`);
    const date = `${m[3]}-${m[2]}-${m[1]}`;
    const arrival = arrivalText.trim() === '' ? null : Number(arrivalText);
    const key = normalizeCommodity(commodity);
    const entry = (district[key] ??= { commodity: commodity.trim(), group: group.trim(), records: [] });
    const existing = entry.records.find(x => x[0] === date);
    if (existing) {
      if (existing[1] !== price || existing[2] !== arrival) throw new Error(`${file}: conflicting ${commodity} ${date}: ${existing[1]} vs ${price}`);
      duplicates++; continue;
    }
    entry.records.push([date, price, arrival]); total++;
  }
}
function r0(row) { return row.slice(0, 5).join('|'); }
for (const v of Object.values(district)) v.records.sort((a, b) => a[0].localeCompare(b[0]));
const dates = Object.values(district).flatMap(v => v.records.map(x => x[0])).sort();
const out = {
  meta: { source: 'Agmarknet "All Type of Report (All Grades)", Gurgaon district', files: files.map(f => path.basename(f)),
    state: 'Haryana', district: 'Gurgaon', unit: 'Rs/Quintal', basis: 'district weighted-average modal price',
    columns: ['date', 'modalPrice', 'arrivalMT'], from: dates[0], to: dates[dates.length - 1] },
  district,
};
writeFileSync(path.join(root, 'data', 'gurgaon-seed.json'), JSON.stringify(out));
console.log(`${total} records, ${Object.keys(district).length} commodities, ${duplicates} identical overlapping rows merged, ${dates[0]} to ${dates[dates.length - 1]}`);
