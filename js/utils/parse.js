// utils/parse.js — lecture des valeurs saisies (nombres, entiers, durées).

/**
 * Lit un nombre décimal (virgule acceptée).
 *
 * @param {*} v - Saisie.
 * @returns {number|null} Nombre positif ou nul, sinon null.
 */
export const parseNum = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) || n < 0 ? null : n; };

/**
 * Lit un entier strictement positif.
 *
 * @param {*} v - Saisie.
 * @returns {number|null} Entier, sinon null.
 */
export const parseInt0 = v => { const s = String(v).trim(); if (!/^\d+$/.test(s)) return null; const n = parseInt(s, 10); return n > 0 ? n : null; };

/**
 * Lit une durée : « 1:23:45 », « 45:10 » (min:s) ou un nombre seul = minutes.
 *
 * @param {*} v - Saisie.
 * @returns {number|null} Secondes ; null si vide ; NaN si invalide.
 */
export function parseDur(v) {
  const s = String(v).trim().replace(',', '.'); if (!s) return null;
  const p = s.split(':');
  if (p.length > 3 || p.some(x => x.trim() === '' || isNaN(Number(x)) || Number(x) < 0)) return NaN;
  if (p.length === 1) return Math.round(Number(p[0]) * 60) || null;
  const n = p.map(Number), sec = p.length === 3 ? n[0] * 3600 + n[1] * 60 + n[2] : n[0] * 60 + n[1];
  return sec > 0 ? Math.round(sec) : null;
}
