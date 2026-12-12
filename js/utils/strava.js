// utils/strava.js — lecture de l’export CSV Strava (activités de course à pied).
import { pad } from './format.js';

function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.slice(0, text.indexOf('\n') >= 0 ? text.indexOf('\n') : text.length);
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some(x => x !== '')) rows.push(row);
  return rows;
}

/**
 * Texte sans accents, en minuscules, pour comparer des intitulés.
 *
 * @param {*} s - Texte.
 * @returns {string} Texte normalisé.
 */
export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'").trim();

const MON = { jan: 0, janv: 0, feb: 1, fev: 1, febr: 1, mar: 2, mars: 2, apr: 3, avr: 3, may: 4, mai: 4, jun: 5, juin: 5, jul: 6, juil: 6, juillet: 6, aug: 7, aou: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

function stravaDate(v) {
  const s = norm(v), iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const year = (s.match(/\b(\d{4})\b/) || [])[1];
  const word = (s.match(/[a-z]+/g) || []).map(w => w.replace(/\.$/, '')).find(w => MON[w] != null || MON[w.slice(0, 3)] != null);
  const day = (s.match(/\b(\d{1,2})\b/) || [])[1];
  if (!year || !word || !day) return null;
  const m = MON[word] != null ? MON[word] : MON[word.slice(0, 3)];
  return `${year}-${pad(m + 1)}-${pad(+day)}`;
}

const sNum = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };

/**
 * Lit l'export CSV de Strava et garde les courses à pied.
 *
 * @param {string} text - Contenu de activities.csv.
 * @returns {{runs: Array, total: number}} Courses trouvées et nombre de lignes lues.
 */
export function parseStrava(text) {
  const rows = parseCSV(text); if (rows.length < 2) throw new Error('vide');
  const H = rows[0].map(norm), all = re => H.map((h, i) => re.test(h) ? i : -1).filter(i => i >= 0);
  const one = re => all(re)[0];
  const iDate = one(/^(activity date|date de l'activite)$/), iType = one(/^(activity type|type d'activite)$/), iName = one(/^(activity name|nom de l'activite)$/);
  const iId = one(/^(activity id|id de l'activite|identifiant de l'activite)$/);
  const iDist = all(/^distance$/), iMov = all(/^(moving time|duree de deplacement|temps de deplacement|temps en mouvement)$/), iEla = all(/^(elapsed time|temps ecoule|duree ecoulee)$/);
  const iUp = all(/^(elevation gain|denivele positif)$/), iDn = all(/^(elevation loss|denivele negatif)$/);
  if (iDate == null || iType == null || !iDist.length) throw new Error('colonnes');
  const pick = (r, idx) => { for (const i of idx) { const n = sNum(r[i] ?? ''); if (n != null) return n; } return null; };
  const out = []; let total = 0;
  rows.slice(1).forEach(r => {
    total++;
    const t = norm(r[iType] || '');
    if (!/\brun\b|course|trail|running/.test(t) || /velo|bike|ride|cycl/.test(t)) return;
    const date = stravaDate(r[iDate] || ''); if (!date) return;
    let km = null;
    for (let k = iDist.length - 1; k >= 0; k--) { const n = sNum(r[iDist[k]] ?? ''); if (n != null) { km = (iDist.length > 1 && k > 0) || n > 1000 ? n / 1000 : n; break; } }
    if (!km || km <= 0) return;
    const time = pick(r, iMov) || pick(r, iEla);
    out.push({ key: iId != null && r[iId] ? 'strava:' + r[iId].trim() : `strava:${date}:${km.toFixed(3)}`, date, name: iName != null ? (r[iName] || '').trim() : '', km: Math.round(km * 1000) / 1000, time: time ? Math.round(time) : null, dplus: pick(r, iUp), dminus: pick(r, iDn) });
  });
  return { runs: out, total };
}
