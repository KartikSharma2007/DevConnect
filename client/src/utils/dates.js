// Small date helpers for profile sections.
// Dates come from the API as "YYYY-MM-DD"; the forms use <input type="month"> ("YYYY-MM").

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parse = (value) => {
  if (!value) return null;
  const [y, m] = String(value).split('-').map(Number);
  if (!y || !m) return null;
  return { y, m };
};

export const toMonthInput = (value) => (value ? String(value).slice(0, 7) : '');

export const fromMonthInput = (value) => (value ? `${value}-01` : null);

export const formatMonthYear = (value) => {
  const d = parse(value);
  return d ? `${MONTHS[d.m - 1]} ${d.y}` : '';
};

export const durationText = (start, end) => {
  const s = parse(start);
  if (!s) return '';
  const now = new Date();
  const e = parse(end) || { y: now.getFullYear(), m: now.getMonth() + 1 };
  const total = (e.y - s.y) * 12 + (e.m - s.m) + 1; // inclusive of the start month
  if (total <= 0) return '';
  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts = [];
  if (years) parts.push(`${years} yr${years > 1 ? 's' : ''}`);
  if (months) parts.push(`${months} mo${months > 1 ? 's' : ''}`);
  return parts.join(' ');
};

export const formatRange = (start, end, isCurrent = false) => {
  const from = formatMonthYear(start);
  const to = isCurrent ? 'Present' : formatMonthYear(end);
  if (!from && !to) return '';
  if (!from) return to;
  return to ? `${from} – ${to}` : from;
};