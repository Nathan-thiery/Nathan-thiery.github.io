// utils/date.js — dates au format « AAAA-MM-JJ » (jour local), semaines commençant le lundi.
import { DOW, DOWL, MONTHS, MS } from '../config.js';
import { pad } from './format.js';

export const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };

export const today = () => fmt(new Date());

export const dow = s => (parse(s).getDay() + 6) % 7;          // 0 = lundi

export const startOfWeek = s => addDays(s, -dow(s));

// =====================================================================
// PÉRIODES (partagées par Stats et Courbes)
// =====================================================================
export const dn = s => Math.round(parse(s).getTime() / 864e5);

export const longDate = s => { const d = parse(s); return `${DOWL[dow(s)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

export const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MS[d.getMonth()]}`; };

export function shiftAnchor(unit, anchor, dir) {
  const d = parse(anchor);
  if (unit === 'week') return addDays(anchor, 7 * dir);
  if (unit === 'month') return fmt(new Date(d.getFullYear(), d.getMonth() + dir, 1));
  if (unit === 'quarter') return fmt(new Date(d.getFullYear(), d.getMonth() + 3 * dir, 1));
  if (unit === 'year') return fmt(new Date(d.getFullYear() + dir, 0, 1));
  return anchor;
}

export function makeBuckets(rs, re, unit) {
  const out = [];
  if (unit === 'week') {
    for (let d = rs; d <= re; d = addDays(d, 1)) out.push({ s: d, e: d, label: `${DOW[dow(d)].toLowerCase()} ${parse(d).getDate()}` });
  } else {
    for (let w = startOfWeek(rs); w <= re; w = addDays(w, 7)) {
      const s = w < rs ? rs : w, e = addDays(w, 6) > re ? re : addDays(w, 6);
      out.push({ s, e, label: shortDate(s) });
    }
  }
  return out;
}

export function genDates(start, days, endStr) {
  const out = [];
  for (let d = start; d <= endStr && out.length < 400; d = addDays(d, 1)) if (days.includes(dow(d))) out.push(d);
  return out;
}
