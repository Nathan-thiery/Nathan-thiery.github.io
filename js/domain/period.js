// domain/period.js — Calcul des périodes (semaine, mois, trimestre, année, tout) à partir des séances enregistrées.
import { MONTHS } from '../config.js';
import { db } from '../state.js';
import { addDays, dn, fmt, parse, shiftAnchor, shortDate, startOfWeek, today } from '../utils/date.js';
import { cap } from '../utils/format.js';

/**
 * Bornes (incluses) d'une période autour d'une date.
 *
 * @param {'week'|'month'|'quarter'|'year'|'all'} unit - Type de période ; « all » couvre toutes les séances.
 * @param {string} anchor - Date de référence (AAAA-MM-JJ).
 * @returns {[string, string]} Premier et dernier jour.
 */
export function periodRange(unit, anchor) {
  const d = parse(anchor), y = d.getFullYear(), m = d.getMonth();
  if (unit === 'week') { const s = startOfWeek(anchor); return [s, addDays(s, 6)]; }
  if (unit === 'month') return [fmt(new Date(y, m, 1)), fmt(new Date(y, m + 1, 0))];
  if (unit === 'quarter') { const q = Math.floor(m / 3) * 3; return [fmt(new Date(y, q, 1)), fmt(new Date(y, q + 3, 0))]; }
  if (unit === 'year') return [`${y}-01-01`, `${y}-12-31`];
  const ds = db.sessions.map(s => s.date).sort();
  return ds.length ? [ds[0], ds[ds.length - 1]] : [today(), today()];
}

/**
 * Libellé lisible d'une période (ex. « Décembre 2026 »).
 *
 * @param {string} unit - Type de période.
 * @param {string} anchor - Date de référence.
 * @returns {string} Libellé affiché dans la barre de période.
 */
export function periodLabel(unit, anchor) {
  const d = parse(anchor), [s, e] = periodRange(unit, anchor);
  if (unit === 'week') return `${shortDate(s)} – ${shortDate(e)}`;
  if (unit === 'month') return `${cap(MONTHS[d.getMonth()])} ${d.getFullYear()}`;
  if (unit === 'quarter') return `T${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`;
  if (unit === 'year') return String(d.getFullYear());
  return 'Tout l’historique';
}

/**
 * Période précédente, tronquée au même point d'avancement si la période courante est en cours.
 *
 * @param {string} unit - Type de période.
 * @param {string} anchor - Date de référence.
 * @returns {[string, string]|null} Bornes de comparaison, ou null pour « tout l'historique ».
 */
export function prevRange(unit, anchor) {
  if (unit === 'all') return null;
  const [ps, pe] = periodRange(unit, shiftAnchor(unit, anchor, -1)), [cs, ce] = periodRange(unit, anchor), t = today();
  if (t >= cs && t <= ce) { const e = addDays(ps, dn(t) - dn(cs)); return [ps, e < pe ? e : pe]; }
  return [ps, pe];
}
