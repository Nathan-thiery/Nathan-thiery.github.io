// ui/curves.js — Page Courbes (évolutions par activité et par exercice).
import { DOWL, EXM } from '../config.js';
import { act, db, isRest, sportOf, ui } from '../state.js';
import { periodRange } from '../domain/period.js';
import { bucketPts, bucketVals, exoIndex, exoKg, weekdayCounts } from '../domain/stats.js';
import { nodata } from './blocks.js';
import { barChart, barStore, buildDist, chartStore, lineChart } from './charts.js';
import { IC } from './icons.js';
import { pageHead, periodBar, render } from './layout.js';
import { roseSvg } from './svg.js';
import { makeBuckets } from '../utils/date.js';
import { esc, fmtClock, nf } from '../utils/format.js';

export const CH = [
  ['km', p => `Kilomètres par ${p}`], ['pace', p => `Allure moyenne par ${p} (course)`], ['load', () => 'Progression des charges'], ['vol', p => `Volume soulevé par ${p}`],
  ['dplus', p => `Dénivelé + par ${p}`], ['feel', () => 'Ressenti moyen'], ['rose', () => 'Jours d’entraînement'], ['dist', () => 'Séances réalisées']
];

/**
 * Contexte des graphiques de la page Courbes.
 *
 * @returns {Object} Période et séances sélectionnées.
 */
export function cx() {
  const { unit, anchor } = ui.per, [rs, re] = periodRange(unit, anchor);
  return { unit, rs, re, ss: db.sessions.filter(s => s.date >= rs && s.date <= re && !isRest(s)), buckets: makeBuckets(rs, re, unit), per: unit === 'week' ? 'jour' : 'semaine',
    dacts: db.activities.filter(a => a.type === 'distance'), ract: db.activities.filter(a => a.type === 'distance' && sportOf(a.id) === 'run'), pacts: db.activities.filter(a => a.type === 'perf') };
}

/**
 * Contrôles d'un graphique de la page Courbes.
 *
 * @param {string} id - Identifiant du graphique.
 * @returns {string} HTML.
 */
export function curveCtl(id) {
  if (id === 'km') return `<div class="btns"><button class="chipbtn" data-a="chartOpt" data-k="cumul" aria-pressed="${ui.chart.cumul}">Cumul</button><button class="chipbtn" data-a="chartOpt" data-k="planned" aria-pressed="${ui.chart.planned}">Prévu</button></div>`;
  if (id === 'load' && exoIndex().size) return `<div class="seg">${Object.entries(EXM).map(([k, n]) => `<button data-a="exMet" data-k="${k}" aria-pressed="${ui.ex.met === k}">${n}</button>`).join('')}</div>`;
  return '';
}

/**
 * Contenu d'un graphique de la page Courbes.
 *
 * @param {string} id - Identifiant du graphique.
 * @param {string} pid - Préfixe d'identifiant (page ou mini-page).
 * @returns {string} HTML.
 */
export function curveBody(id, pid) {
  const { unit, rs, re, ss, buckets, per, dacts, ract, pacts } = cx(), cid = pid + id;
  if (id === 'km') {
    if (!dacts.length) return nodata('Aucune activité « Km / distance ». Crée-en une dans Planifier.');
    const series = [];
    dacts.forEach(a => {
      const mine = db.sessions.filter(s => s.actId === a.id);
      const real = bucketPts(buckets, mine.filter(s => s.done), s => (s.result && s.result.km) || 0, ui.chart.cumul, true);
      if (real.some(p => p.v)) series.push({ name: a.name, color: a.color, pts: real });
      if (ui.chart.planned) { const pl = bucketPts(buckets, mine, s => s.km || 0, ui.chart.cumul, false); if (pl.some(p => p.v)) series.push({ name: a.name + ' (prévu)', color: a.color, dashed: true, pts: pl }); }
    });
    return lineChart(cid, { rs, re, series, fmt: v => nf(Math.round(v * 10) / 10) + ' km', label: `Kilomètres par ${per}` }) || nodata('Aucun kilomètre enregistré sur cette période.');
  }
  if (id === 'pace') {
    const series = ract.map(a => ({ name: a.name, color: a.color, vals: buckets.map(b => {
      const m = ss.filter(x => x.done && x.actId === a.id && x.date >= b.s && x.date <= b.e && x.result && x.result.km && x.result.time);
      const k = m.reduce((t, x) => t + x.result.km, 0);
      return k ? m.reduce((t, x) => t + x.result.time, 0) / k : 0;
    }) }));
    const ch = barChart(cid, { buckets, series, fmt: v => fmtClock(v) + ' /km', label: `Allure moyenne par ${per}` });
    return ch ? ch + '<p class="hint" style="margin-top:8px">Course à pied uniquement. Plus la barre est basse, plus tu vas vite.</p>' : nodata('Aucune sortie de course à pied avec distance et temps sur cette période.');
  }
  if (id === 'load') {
    const idx = exoIndex();
    if (!idx.size) return nodata('Aucune charge enregistrée. Renseigne un exercice avec sa charge en validant une séance « Perf / exos ».');
    const keys = [...idx.keys()].sort((a, b) => idx.get(b).rows.length - idx.get(a).rows.length);
    const key = idx.has(ui.ex.key) ? ui.ex.key : keys[0], ex = idx.get(key), met = ui.ex.met;
    const rows = ex.rows.filter(r => r.date >= rs && r.date <= re), color = act(ex.rows[0].actId).color;
    const val = r => met === 'vol' ? exoKg(r.e) : met === 'rm' ? r.e.k * (1 + (r.e.r || 1) / 30) : r.e.k;
    const chart = barChart(cid, { buckets, stacked: false, series: [{ name: ex.name, color, vals: bucketVals(buckets, rows, val, met === 'vol' ? 'sum' : 'max') }], fmt: v => nf(Math.round(v * 10) / 10) + ' kg', label: `${EXM[met]} pour ${ex.name}` }) || nodata('Aucune donnée pour cet exercice sur cette période.');
    return `<div class="exsel">${keys.map(k => `<button class="chipbtn" data-a="exSel" data-k="${esc(k)}" aria-pressed="${k === key}">${esc(idx.get(k).name)}</button>`).join('')}</div>${chart}${met === 'rm' ? '<p class="hint" style="margin-top:8px">Estimation de la charge maximale sur 1 répétition (formule d’Epley).</p>' : ''}`;
  }
  if (id === 'vol') {
    const exoSum = s => ((s.result && s.result.exos) || []).reduce((t, e) => t + exoKg(e), 0);
    const series = pacts.map(a => ({ name: a.name, color: a.color, vals: bucketVals(buckets, db.sessions.filter(s => s.done && s.actId === a.id), exoSum) }));
    return barChart(cid, { buckets, stacked: true, series, fmt: v => nf(Math.round(v)) + ' kg', label: `Volume soulevé par ${per}` }) || nodata('Aucune charge soulevée sur cette période.');
  }
  if (id === 'dplus') {
    const series = dacts.map(a => ({ name: a.name, color: a.color, vals: bucketVals(buckets, db.sessions.filter(s => s.done && s.actId === a.id), s => (s.result && s.result.dplus) || 0) }));
    return barChart(cid, { buckets, stacked: true, series, fmt: v => nf(Math.round(v)) + ' m', label: `Dénivelé positif par ${per}` }) || nodata('Aucun dénivelé enregistré sur cette période.');
  }
  if (id === 'feel') {
    const fp = [];
    buckets.forEach(b => { const f = ss.filter(s => s.done && s.result && s.result.feeling && s.date >= b.s && s.date <= b.e); if (f.length) fp.push({ d: b.s, v: f.reduce((t, s) => t + s.result.feeling, 0) / f.length }); });
    return lineChart(cid, { rs, re, series: [{ name: 'Ressenti moyen', color: '#F5B547', pts: fp }], fixed: [1, 5], fmt: v => nf(Math.round(v * 10) / 10) + ' / 5', label: 'Ressenti moyen' }) || nodata('Aucun ressenti saisi sur cette période.');
  }
  if (id === 'rose') {
    if (!ss.some(s => s.done)) return nodata('Aucune séance validée sur cette période.');
    const acts = db.activities.filter(a => ss.some(s => s.done && s.actId === a.id));
    const cnt = weekdayCounts(ss), tot = cnt.map(a => a.reduce((t, x) => t + x.v, 0)), best = tot.indexOf(Math.max(...tot));
    return `<div class="two"><div>${roseSvg(cnt)}</div><div class="sec"><p>Jour le plus actif : <b>${DOWL[best]}</b> (${tot[best]} séance${tot[best] > 1 ? 's' : ''}).</p><div class="lgline" style="flex-direction:column;gap:6px;margin:0">${acts.map(a => `<span><i class="dot" style="--c:${a.color}"></i>${esc(a.name)}</span>`).join('')}</div></div></div>`;
  }
  return buildDist(rs, re, unit, ss);
}

/**
 * Page Courbes.
 *
 * @returns {string} HTML de la page.
 */
export function pageCurves() {
  Object.keys(chartStore).forEach(k => delete chartStore[k]);
  Object.keys(barStore).forEach(k => delete barStore[k]);
  const { per } = cx();
  return pageHead('Courbes', 'L’évolution de tes activités') + periodBar() + `<div class="chgrid">${CH.map(([id, t]) =>
    `<section class="card" data-card="${id}"><div class="chart-h"><h2>${t(per)}</h2><div class="ctl">${curveCtl(id)}<button class="icon-btn sm" data-a="detail" data-k="chart" data-v="${id}" aria-label="Explorer : ${esc(t(per))}">${IC.expand}</button></div></div>${curveBody(id, '')}</section>`).join('')}</div>`;
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  exSel: t => { ui.ex.key = t.dataset.k; render(); },
  exMet: t => { ui.ex.met = t.dataset.k; render(); }
};
