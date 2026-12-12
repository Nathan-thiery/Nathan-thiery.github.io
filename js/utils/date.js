// utils/date.js — dates au format « AAAA-MM-JJ » (jour local), semaines commençant le lundi.
import { DOW, DOWL, MONTHS, MS } from '../config.js';
import { pad } from './format.js';

/**
 * Formate une date en AAAA-MM-JJ (jour local).
 *
 * @param {Date} d - Date.
 * @returns {string} Texte.
 */
export const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Lit une date AAAA-MM-JJ comme minuit local.
 *
 * @param {string} s - Texte.
 * @returns {Date} Date.
 */
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/**
 * Ajoute des jours à une date.
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @param {number} n - Jours (négatif pour reculer).
 * @returns {string} Nouvelle date.
 */
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };

/**
 * Date du jour.
 *
 * @returns {string} AAAA-MM-JJ.
 */
export const today = () => fmt(new Date());

/**
 * Jour de la semaine.
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @returns {number} 0 = lundi … 6 = dimanche.
 */
export const dow = s => (parse(s).getDay() + 6) % 7;          // 0 = lundi

/**
 * Lundi de la semaine d'une date.
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @returns {string} Date du lundi.
 */
export const startOfWeek = s => addDays(s, -dow(s));

/**
 * Numéro de jour (pour compter des écarts en jours).
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @returns {number} Jours depuis 1970.
 */
export const dn = s => Math.round(parse(s).getTime() / 864e5);

/**
 * Date complète (« lundi 7 décembre 2026 »).
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @returns {string} Texte.
 */
export const longDate = s => { const d = parse(s); return `${DOWL[dow(s)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

/**
 * Date courte (« 7 déc. »).
 *
 * @param {string} s - Date AAAA-MM-JJ.
 * @returns {string} Texte.
 */
export const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MS[d.getMonth()]}`; };

/**
 * Déplace la date de référence d'une période.
 *
 * @param {string} unit - Type de période.
 * @param {string} anchor - Date de référence.
 * @param {number} dir - 1 ou -1.
 * @returns {string} Nouvelle date.
 */
export function shiftAnchor(unit, anchor, dir) {
  const d = parse(anchor);
  if (unit === 'week') return addDays(anchor, 7 * dir);
  if (unit === 'month') return fmt(new Date(d.getFullYear(), d.getMonth() + dir, 1));
  if (unit === 'quarter') return fmt(new Date(d.getFullYear(), d.getMonth() + 3 * dir, 1));
  if (unit === 'year') return fmt(new Date(d.getFullYear() + dir, 0, 1));
  return anchor;
}

/**
 * Découpe une période en tranches (jours pour une semaine, semaines sinon).
 *
 * @param {string} rs - Premier jour.
 * @param {string} re - Dernier jour.
 * @param {string} unit - Type de période.
 * @returns {Array<{s: string, e: string, label: string}>} Tranches.
 */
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

/**
 * Dates correspondant à des jours de la semaine, dans la limite de 400.
 *
 * @param {string} start - Premier jour.
 * @param {number[]} days - Jours voulus (0 = lundi).
 * @param {string} endStr - Dernier jour.
 * @returns {string[]} Dates.
 */
export function genDates(start, days, endStr) {
  const out = [];
  for (let d = start; d <= endStr && out.length < 400; d = addDays(d, 1)) if (days.includes(dow(d))) out.push(d);
  return out;
}
