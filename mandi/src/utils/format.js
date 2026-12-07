export const amount = (n, symbol = '') => Number.isFinite(n) ? symbol + n.toFixed(2) : '—';

export const pct = (n, signed = true) => (signed && n > 0 ? '+' : '') + n.toFixed(2) + '%';

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mmdd = (d) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMon = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
export const monYY = (d) => `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
export const clock = (d) => {
  let h = d.getHours();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${pad(h)}:${pad(d.getMinutes())} ${ap}`;
};

// "nice" axis ticks
export function niceTicks(min, max, count = 6) {
  const span = max - min || 1;
  const rough = span / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}
