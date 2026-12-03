export function indiaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function validPrice(value) {
  if (
    value == null ||
    String(value).trim() === ''
  ) {
    return null;
  }

  const n = Number(value);

  return Number.isFinite(n) && n > 0
    ? n
    : null;
}