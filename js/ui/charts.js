// ui/charts.js — Graphiques en courbes et en barres empilées, avec leur interaction (survol).
import { DOW, MS } from '../config.js';
import { db } from '../state.js';
import { nodata } from './blocks.js';
import { dayModal } from './calendar.js';
import { cx } from './curves.js';
import { openModal } from './modal.js';
import { $, $$ } from './dom.js';
import { yScale } from '../utils/chart.js';
import { addDays, dn, dow, fmt, makeBuckets, parse, shortDate, today } from '../utils/date.js';
import { esc } from '../utils/format.js';

export const chartStore = {};

/**
 * Ligne pointillée rouge marquant la date du jour, uniquement si elle tombe dans la période affichée.
 *
 * @param {number} px - Abscisse de la date du jour dans le dessin (ou NaN si hors période).
 * @param {number} mt - Haut de la zone de tracé.
 * @param {number} ih - Hauteur de la zone de tracé.
 * @returns {string} SVG, ou chaîne vide.
 */
function todayLine(px, mt, ih) {
  if (!Number.isFinite(px)) return '';
  return `<line class="today-ln" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${mt}" y2="${mt + ih}" stroke="#FF4D4F" stroke-width="1.6" stroke-dasharray="5 4"/><text class="today-tx" x="${px.toFixed(1)}" y="${mt - 3}" text-anchor="middle" fill="#FF4D4F">aujourd’hui</text>`;
}

/**
 * Graphique en courbes.
 *
 * @param {string} id - Identifiant du graphique.
 * @param {Object} o - Options : rs, re, series, fmt, zero, fixed, label.
 * @returns {string} HTML.
 */
export function lineChart(id, o) {
  const series = o.series.filter(s => s.pts.length);
  if (!series.length) { delete chartStore[id]; return ''; }
  series.forEach(s => s.pts.sort((a, b) => a.d < b.d ? -1 : 1));
  const W = 720, H = 270, ml = 76, mr = 18, mt = 14, mb = 32, iw = W - ml - mr, ih = H - mt - mb;
  const d0 = dn(o.rs), span = dn(o.re) - d0;
  const x = d => span <= 0 ? ml + iw / 2 : ml + iw * Math.max(0, Math.min(1, (dn(d) - d0) / span));
  const sc = yScale(series.flatMap(s => s.pts.map(p => p.v)), o.zero !== false, o.fixed);
  const y = v => mt + ih - (v - sc.min) / (sc.max - sc.min) * ih;
  let g = '';
  const nt = Math.round((sc.max - sc.min) / sc.step);
  for (let i = 0; i <= nt; i++) {
    const v = sc.min + sc.step * i, yy = y(v);
    g += `<line x1="${ml}" x2="${W - mr}" y1="${yy}" y2="${yy}" stroke="#fff" stroke-opacity="${i ? .07 : .22}" ${i ? 'stroke-dasharray="3 5"' : ''}/><text x="${ml - 10}" y="${yy + 4}" text-anchor="end">${esc(o.fmt(v))}</text>`;
  }
  if (span <= 7 && span > 0) for (let i = 0; i <= span; i++) { const d = addDays(o.rs, i); g += `<text x="${x(d)}" y="${H - 9}" text-anchor="middle">${DOW[dow(d)].toLowerCase()} ${parse(d).getDate()}</text>`; }
  else if (span <= 0) g += `<text x="${x(o.rs)}" y="${H - 9}" text-anchor="middle">${esc(shortDate(o.rs))}</text>`;
  else for (let i = 0; i <= 5; i++) {
    const d = addDays(o.rs, Math.round(span * i / 5)), dt = parse(d);
    g += `<text x="${x(d)}" y="${H - 9}" text-anchor="${i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}">${span > 300 ? `${MS[dt.getMonth()]} ${String(dt.getFullYear()).slice(2)}` : esc(shortDate(d))}</text>`;
  }
  const t = today();
  if (span > 0 && t >= o.rs && t <= o.re) g += todayLine(x(t), mt, ih);
  let defs = '';
  series.forEach((s, i) => {
    const dd = s.pts.map((p, j) => `${j ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' '), da = s.dashed ? 'stroke-dasharray="7 6"' : '';
    if (!s.dashed && s.pts.length > 1 && series.length <= 2) {
      defs += `<linearGradient id="ga-${id}-${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".30"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
      g += `<path d="${dd} L${x(s.pts[s.pts.length - 1].d).toFixed(1)} ${y(sc.min)} L${x(s.pts[0].d).toFixed(1)} ${y(sc.min)} Z" fill="url(#ga-${id}-${i})"/>`;
    }
    g += `<path class="ln" style="--c:${s.color}" d="${dd}" fill="none" stroke="${s.color}" stroke-width="${s.dashed ? 1.8 : 2.8}" stroke-linejoin="round" stroke-linecap="round" ${da} ${s.dashed ? 'opacity=".8"' : ''}/>`;
    if (!s.dashed && s.pts.length <= 60) s.pts.forEach(p => { g += `<circle cx="${x(p.d).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.8" fill="#1a110d" stroke="${s.color}" stroke-width="2.2"/>`; });
  });
  g += `<line class="cur" x1="0" x2="0" y1="${mt}" y2="${mt + ih}" stroke="#fff" stroke-opacity=".4" stroke-dasharray="4 4" style="display:none"/>`;
  chartStore[id] = { W, x, series, fmt: o.fmt, dates: [...new Set(series.flatMap(s => s.pts.map(p => p.d)))].sort() };
  const lg = series.map(s => `<span><i class="dot" style="--c:${s.color};${s.dashed ? 'opacity:.5' : ''}"></i>${esc(s.name)}</span>`).join('');
  return `<div class="chartbox" data-id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}"><defs>${defs}</defs>${g}</svg><div class="tip" hidden></div></div><div class="lgline">${lg}</div>`;
}

/**
 * Branche l'interaction (survol) des graphiques en courbes.
 *
 * @param {ParentNode} root - Conteneur.
 */
export function bindCharts(root = document) {
  $$('.chartbox[data-id]', root).forEach(box => {
    const c = chartStore[box.dataset.id]; if (!c || box._b) return; box._b = 1;
    const svg = $('svg', box), tip = $('.tip', box), cur = $('.cur', svg);
    const near = e => { const r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) / r.width * c.W; let b = c.dates[0]; c.dates.forEach(d => { if (Math.abs(c.x(d) - vx) < Math.abs(c.x(b) - vx)) b = d; }); return b; };
    const move = e => {
      const r = svg.getBoundingClientRect(), best = near(e), px = c.x(best);
      cur.setAttribute('x1', px); cur.setAttribute('x2', px); cur.style.display = '';
      tip.hidden = false;
      tip.innerHTML = `<b>${esc(shortDate(best))} ${parse(best).getFullYear()}</b>` + c.series.map(s => { const p = s.pts.find(q => q.d === best); return p ? `<div><i class="dot" style="--c:${s.color}"></i>${esc(s.name)} : ${esc(c.fmt(p.v))}</div>` : ''; }).join('') + `<em>${e.pointerType === 'mouse' ? 'Clique pour ouvrir ce jour' : 'Touche encore pour ouvrir ce jour'}</em>`;
      tip.style.left = Math.min(Math.max(px / c.W * r.width, 100), r.width - 100) + 'px';
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tip.hidden = true; cur.style.display = 'none'; } });
    svg.addEventListener('click', e => {
      const best = near(e);
      if (e.pointerType === 'touch' && box._armed !== best) { box._armed = best; return; }
      openModal(dayModal(best));
    });
  });
}

/**
 * Ligne « aujourd'hui » sur un graphique en barres découpé en tranches.
 *
 * @param {Array<{s: string, e: string}>} buckets - Tranches (voir makeBuckets).
 * @param {number} ml - Marge gauche.
 * @param {number} slot - Largeur d'une tranche.
 * @param {number} mt - Haut de la zone de tracé.
 * @param {number} ih - Hauteur de la zone de tracé.
 * @returns {string} SVG, ou chaîne vide si aujourd'hui n'est pas dans la période.
 */
export function distToday(buckets, ml, slot, mt, ih) {
  const t = today(), i = buckets.findIndex(b => t >= b.s && t <= b.e);
  if (i < 0) return '';
  const b = buckets[i], frac = (dn(t) - dn(b.s) + .5) / (dn(b.e) - dn(b.s) + 1);
  return todayLine(ml + slot * (i + frac), mt, ih);
}

/** Contexte d'interaction des histogrammes, par identifiant de graphique. */
export const barStore = {};

/**
 * Histogramme par tranche de période (jour ou semaine), en barres empilées ou groupées.
 *
 * @param {string} id - Identifiant du graphique.
 * @param {Object} o - Options.
 * @param {Array<{s: string, e: string, label: string}>} o.buckets - Tranches (voir makeBuckets).
 * @param {Array<{name: string, color: string, vals: number[]}>} o.series - Une valeur par tranche et par série (0 = rien).
 * @param {Function} o.fmt - Formatage d'une valeur.
 * @param {boolean} [o.stacked] - Barres empilées (somme) plutôt que côte à côte.
 * @param {string} o.label - Description accessible.
 * @returns {string} HTML, ou chaîne vide s'il n'y a aucune valeur.
 */
export function barChart(id, o) {
  const { buckets, fmt } = o, series = o.series.filter(s => s.vals.some(v => v > 0)), n = buckets.length;
  const totals = buckets.map((_, i) => o.stacked ? series.reduce((t, s) => t + (s.vals[i] || 0), 0) : Math.max(0, ...series.map(s => s.vals[i] || 0)));
  const mx = Math.max(0, ...totals);
  if (!series.length || !(mx > 0)) { delete barStore[id]; delete chartStore[id]; return ''; }
  const sc = yScale([0, mx], true);
  const W = 720, H = 250, ml = 76, mr = 14, mt = 18, mb = 30, iw = W - ml - mr, ih = H - mt - mb;
  const slot = iw / n, bw = Math.max(3, Math.min(slot * 0.7, 34)), y = v => mt + ih - v / sc.max * ih;
  let g = '';
  const nt = Math.round(sc.max / sc.step);
  for (let i = 0; i <= nt; i++) { const v = sc.step * i, yy = y(v); g += `<line x1="${ml}" x2="${W - mr}" y1="${yy}" y2="${yy}" stroke="#fff" stroke-opacity="${i ? .07 : .22}" ${i ? 'stroke-dasharray="3 5"' : ''}/><text x="${ml - 10}" y="${yy + 4}" text-anchor="end">${esc(fmt(v))}</text>`; }
  const lab = Math.max(1, Math.ceil(n / 8)), data = [];
  buckets.forEach((b, i) => {
    const cx = ml + slot * (i + .5), items = series.filter(s => s.vals[i] > 0).map(s => ({ name: s.name, color: s.color, v: s.vals[i] }));
    data.push({ label: b.label, items });
    if (o.stacked) { let acc = 0; items.forEach(it => { const h = it.v / sc.max * ih; g += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(y(acc + it.v) + 1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h - 2).toFixed(1)}" fill="${it.color}" rx="3"/>`; acc += it.v; }); }
    else { const w = bw / Math.max(1, series.length); series.forEach((s, k) => { const v = s.vals[i]; if (!(v > 0)) return; const h = v / sc.max * ih; g += `<rect x="${(cx - bw / 2 + k * w).toFixed(1)}" y="${y(v).toFixed(1)}" width="${Math.max(2, w - 1).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" fill="${s.color}" rx="3"/>`; }); }
    if (i % lab === 0) g += `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(b.label)}</text>`;
  });
  g += distToday(buckets, ml, slot, mt, ih);
  g += `<rect class="hov" x="0" y="${mt}" width="0" height="${ih}" fill="#fff" opacity=".07" rx="6" style="display:none"/>`;
  barStore[id] = { W, ml, n, slot, data, fmt };
  // même forme que les courbes, pour le tableau « chiffres clés » des mini-pages
  chartStore[id] = { bar: true, fmt, series: series.map(s => ({ name: s.name, color: s.color, pts: s.vals.map((v, i) => ({ d: buckets[i].s, v })).filter(p => p.v > 0) })) };
  const lg = series.map(s => `<span><i class="dot" style="--c:${s.color}"></i>${esc(s.name)}</span>`).join('');
  return `<div class="barbox" data-id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">${g}</svg><div class="tip" hidden></div></div><div class="lgline">${lg}</div>`;
}

/**
 * Branche l'interaction (survol, toucher) des histogrammes.
 *
 * @param {ParentNode} root - Conteneur.
 */
export function bindBars(root = document) {
  $$('.barbox[data-id]', root).forEach(box => {
    const c = barStore[box.dataset.id]; if (!c || box._b) return; box._b = 1;
    const svg = $('svg', box), tip = $('.tip', box), hov = $('.hov', svg);
    const move = e => {
      const r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) / r.width * c.W;
      const i = Math.max(0, Math.min(c.n - 1, Math.floor((vx - c.ml) / c.slot))), d = c.data[i];
      hov.setAttribute('x', c.ml + c.slot * i); hov.setAttribute('width', c.slot); hov.style.display = '';
      tip.hidden = false;
      tip.innerHTML = `<b>${esc(d.label)}</b>` + (d.items.length ? d.items.map(it => `<div><i class="dot" style="--c:${it.color}"></i>${esc(it.name)} : ${esc(c.fmt(it.v))}</div>`).join('') : '<div>Rien sur cette période</div>');
      tip.style.left = Math.min(Math.max((c.ml + c.slot * (i + .5)) / c.W * r.width, 90), r.width - 90) + 'px';
    };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tip.hidden = true; hov.style.display = 'none'; } });
  });
}

let distCtx = null;

/**
 * Barres empilées par activité sur la période.
 *
 * @param {string} rs - Premier jour.
 * @param {string} re - Dernier jour.
 * @param {string} unit - Type de période.
 * @param {Session[]} ss - Séances.
 * @returns {string} HTML.
 */
export function buildDist(rs, re, unit, ss) {
  const done = ss.filter(s => s.done);
  if (!done.length) { distCtx = null; return nodata('Aucune séance validée sur cette période.'); }
  const buckets = makeBuckets(rs, re, unit), n = buckets.length;
  const acts = db.activities.filter(a => done.some(s => s.actId === a.id));
  const data = buckets.map(b => ({ label: b.label, items: acts.map(a => ({ name: a.name, color: a.color, v: done.filter(s => s.actId === a.id && s.date >= b.s && s.date <= b.e).length })).filter(i => i.v) }));
  const mx = Math.max(1, ...data.map(d => d.items.reduce((t, i) => t + i.v, 0)));
  const stepY = Math.ceil(mx / 4), ymax = stepY * 4;
  const W = 720, H = 240, ml = 44, mr = 12, mt = 12, mb = 28, iw = W - ml - mr, ih = H - mt - mb;
  const slot = iw / n, bw = Math.max(3, Math.min(slot * 0.66, 30));
  const y = v => mt + ih - v / ymax * ih;
  let g = '';
  for (let i = 0; i <= 4; i++) { const yy = y(stepY * i); g += `<line x1="${ml}" x2="${W - mr}" y1="${yy}" y2="${yy}" stroke="#fff" stroke-opacity="${i ? .07 : .22}" ${i ? 'stroke-dasharray="3 5"' : ''}/><text x="${ml - 10}" y="${yy + 4}" text-anchor="end">${stepY * i}</text>`; }
  const lab = Math.max(1, Math.ceil(n / 8));
  data.forEach((d, i) => {
    const cx = ml + slot * (i + .5); let acc = 0;
    d.items.forEach(it => { const h = it.v / ymax * ih; g += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(y(acc + it.v) + 1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h - 2).toFixed(1)}" fill="${it.color}" rx="3"/>`; acc += it.v; });
    if (i % lab === 0) g += `<text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(buckets[i].label)}</text>`;
  });
  g += distToday(buckets, ml, slot, mt, ih);
  g += `<rect class="hov" x="0" y="${mt}" width="0" height="${ih}" fill="#fff" opacity=".07" rx="6" style="display:none"/>`;
  distCtx = { W, ml, iw, n, slot, data };
  const lg = acts.map(a => `<span><i class="dot" style="--c:${a.color}"></i>${esc(a.name)}</span>`).join('');
  return `<div class="distbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Séances réalisées par ${unit === 'week' ? 'jour' : 'semaine'}">${g}</svg><div class="tip" hidden></div></div><div class="lgline">${lg}</div>`;
}

/**
 * Branche l'interaction (survol) des barres empilées.
 *
 * @param {ParentNode} root - Conteneur.
 */
export function bindDist(root = document) {
  const box = $('.distbox', root); if (!box || !distCtx || box._b) return; box._b = 1;
  const svg = $('svg', box), tip = $('.tip', box), hov = $('.hov', svg), c = distCtx;
  const move = e => {
    const r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) / r.width * c.W;
    const i = Math.max(0, Math.min(c.n - 1, Math.floor((vx - c.ml) / c.slot)));
    const d = c.data[i];
    hov.setAttribute('x', c.ml + c.slot * i); hov.setAttribute('width', c.slot); hov.style.display = '';
    tip.hidden = false;
    tip.innerHTML = `<b>${esc(d.label)}</b>` + (d.items.length ? d.items.map(it => `<div><i class="dot" style="--c:${it.color}"></i>${esc(it.name)} : ${it.v}</div>`).join('') : '<div>Aucune séance</div>');
    tip.style.left = Math.min(Math.max((c.ml + c.slot * (i + .5)) / c.W * r.width, 90), r.width - 90) + 'px';
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tip.hidden = true; hov.style.display = 'none'; } });
}
