// domain/stats.js — Calculs métier sur les séances : statistiques de période, régularité, résumés, index des exercices.
import { act, db, isRest, sportOf, status, typeOf } from '../state.js';
import { addDays, dn, dow, startOfWeek, today } from '../utils/date.js';
import { fmtClock, fmtPace, nf } from '../utils/format.js';

/**
 * Statistiques des séances d'une période : comptes par statut, km, temps, dénivelé, charges soulevées…
 *
 * @param {string} rs - Premier jour.
 * @param {string} re - Dernier jour.
 * @returns {Object} Totaux et listes dérivées de la période.
 */
export function pstats(rs, re) {
  const ss = db.sessions.filter(s => s.date >= rs && s.date <= re && !isRest(s));   // un jour de repos n'est pas une séance
  const o = { n: ss.length, done: 0, missed: 0, todo: 0, km: 0, time: 0, dplus: 0, kg: 0, pk: 0, pt: 0, fs: 0, fn: 0, kmBy: { run: 0, bike: 0, other: 0 }, byAct: new Map() };
  ss.forEach(s => {
    o[status(s)]++;
    if (!s.done) return;
    o.byAct.set(s.actId, (o.byAct.get(s.actId) || 0) + 1);
    const r = s.result || {}, ty = typeOf(s.actId);
    if (r.feeling) { o.fs += r.feeling; o.fn++; }
    if (ty === 'distance') {
      const sp = sportOf(s.actId);
      o.km += r.km || 0; o.time += r.time || 0; o.dplus += r.dplus || 0; o.kmBy[sp] += r.km || 0;
      if (r.km && r.time && sp === 'run') { o.pk += r.km; o.pt += r.time; }   // l'allure moyenne ne concerne que la course à pied
    }
    if (ty === 'perf') (r.exos || []).forEach(e => { o.kg += exoKg(e); });
  });
  return o;
}

/**
 * Valeur agrégée de séances pour chaque tranche de période (voir makeBuckets).
 *
 * @param {Array<{s: string, e: string}>} buckets - Tranches.
 * @param {Session[]} list - Séances à agréger.
 * @param {Function} fn - Valeur d'une séance.
 * @param {'sum'|'max'} [agg] - Somme (par défaut) ou maximum.
 * @returns {number[]} Une valeur par tranche (0 s'il n'y a rien).
 */
export function bucketVals(buckets, list, fn, agg = 'sum') {
  return buckets.map(b => {
    const vs = list.filter(s => s.date >= b.s && s.date <= b.e).map(fn);
    return agg === 'max' ? Math.max(0, ...vs) : vs.reduce((t, v) => t + v, 0);
  });
}

/**
 * Série de semaines consécutives avec au moins une séance validée.
 *
 * @returns {{cur: number, best: number, wk: Set<string>}} Série en cours, meilleure série et semaines actives (lundis).
 */
export function streak() {
  const wk = new Set(db.sessions.filter(s => s.done && !isRest(s)).map(s => startOfWeek(s.date)));
  let cur = 0, w = startOfWeek(today());
  if (!wk.has(w)) w = addDays(w, -7);
  while (wk.has(w)) { cur++; w = addDays(w, -7); }
  let best = 0, run = 0, prev = null;
  [...wk].sort().forEach(x => { run = prev && addDays(prev, 7) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  return { cur, best, wk };
}

/**
 * Taux de séances tenues.
 *
 * @param {{done: number, missed: number}} c - Comptes de séances réalisées et manquées.
 * @returns {number|null} Proportion entre 0 et 1, ou null s'il n'y a rien à mesurer.
 */
export const rateOf = c => { const p = c.done + c.missed; return p ? c.done / p : null; };

/**
 * Résumé d'une séance validée en une ligne (distance · temps · allure, exercices, quantité ou note).
 *
 * @param {Session} s - Séance.
 * @returns {string} Texte court.
 */
export const sessSummary = s => {
  const r = s.result || {}, ty = typeOf(s.actId);
  if (ty === 'distance') return [r.km != null ? nf(r.km) + ' km' : '', r.time ? fmtClock(r.time) : '', r.km && r.time && sportOf(s.actId) === 'run' ? fmtPace(r.km, r.time) + ' /km' : ''].filter(Boolean).join(' · ') || 'Séance validée';
  if (ty === 'perf') { const n = (r.exos || []).length, kg = (r.exos || []).reduce((t, e) => t + exoKg(e), 0); return n ? `${n} exercice${n > 1 ? 's' : ''}${kg ? ' · ' + nf(Math.round(kg)) + ' kg' : ''}` : 'Séance validée'; }
  if (ty === 'qty') return r.qty != null ? nf(r.qty) : 'Séance validée';
  return r.note ? r.note.slice(0, 40) : 'Séance validée';
};

/**
 * Nombre de séances par jour de la semaine.
 *
 * @param {Session[]} ss - Séances à compter.
 * @returns {number[]} Sept compteurs, lundi en premier.
 */
export function weekdayCounts(ss) {
  const cnt = Array.from({ length: 7 }, () => new Map());
  ss.filter(s => s.done).forEach(s => { const m = cnt[dow(s.date)]; m.set(s.actId, (m.get(s.actId) || 0) + 1); });
  return cnt.map(m => [...m].map(([id, v]) => ({ color: act(id).color, name: act(id).name, v })));
}

/**
 * Index des exercices de musculation saisis, avec leurs séances.
 *
 * @returns {Array} Un élément par exercice (nom normalisé).
 */
export function exoIndex() {
  const m = new Map();
  db.sessions.filter(s => s.done && s.result && typeOf(s.actId) === 'perf').forEach(s => (s.result.exos || []).forEach(e => {
    if (!e.n || !(e.k > 0)) return;
    const k = e.n.trim().toLowerCase();
    if (!m.has(k)) m.set(k, { name: e.n.trim(), rows: [] });
    m.get(k).rows.push({ date: s.date, e, actId: s.actId });
  }));
  return m;
}

/**
 * Valeurs d'une série par tranche de période, pour un graphique.
 *
 * @param {Array} buckets - Tranches (voir makeBuckets).
 * @param {Session[]} list - Séances à agréger.
 * @param {Function} fn - Valeur d'une séance.
 * @param {boolean} cumul - Cumule les valeurs.
 * @param {boolean} skipFuture - Ignore les tranches à venir.
 * @returns {Array} Points {d, v}.
 */
export function bucketPts(buckets, list, fn, cumul, skipFuture) {
  const td = today(), pts = []; let acc = 0;
  buckets.forEach(b => {
    const v = list.filter(s => s.date >= b.s && s.date <= b.e).reduce((t, s) => t + fn(s), 0);
    acc += v;
    if (!(skipFuture && b.s > td)) pts.push({ d: b.s, v: cumul ? acc : v });
  });
  return pts;
}

/**
 * Écart moyen, en jours, entre des dates d'entraînement.
 *
 * @param {string[]} dates - Dates (doublons ignorés).
 * @returns {number|null} Jours, ou null s'il y a moins de deux dates.
 */
export function avgGap(dates) { const ds = [...new Set(dates)].sort(); if (ds.length < 2) return null; return (dn(ds[ds.length - 1]) - dn(ds[0])) / (ds.length - 1); }

/**
 * Tonnage d'un exercice (séries × répétitions × charge).
 *
 * @param {{s?: number, r?: number, k?: number}} e - Exercice saisi.
 * @returns {number} Kilos soulevés, 0 si répétitions ou charge manquent.
 */
export const exoKg = e => (e.k != null && e.r != null) ? (e.s || 1) * e.r * e.k : 0;
