// main.js — code de l'application, déplacé tel quel depuis index.html (migration en cours).
/* =====================================================================
   Cadence – carnet de séances
   Données stockées localement (localStorage), sauvegarde JSON possible.
   ===================================================================== */

import { TYPES, TYPE_HELP, PR_DIST, FEEL, ST, PAL, PAGES, DOW, DOWL, MONTHS, MS, EXM } from './config.js';
import { pad, esc, uid, cap, nf, fmtClock, fmtDur, fmtPace, ink } from './utils/format.js';
import { fmt, parse, addDays, today, dow, startOfWeek, dn, longDate, shortDate, shiftAnchor, makeBuckets, genDates } from './utils/date.js';
import { parseNum, parseInt0, parseDur } from './utils/parse.js';
import { norm, parseStrava } from './utils/strava.js';
import { yScale } from './utils/chart.js';
import { db, setDb, ui, save, onSaveError, getS, getA, act, status, typeOf, sortedSessions, byDate, cleanSeries, freeColor } from './state.js';
import { periodRange, periodLabel, prevRange } from './domain/period.js';
import { pstats, streak, rateOf, sessSummary, weekdayCounts, exoIndex, bucketPts, avgGap, exoKg } from './domain/stats.js';
import { nodata, fm, KP, TBL, TR, SEC, goBtn, shortY, gapTxt } from './ui/blocks.js';
import { sessionCard, chipHtml, prCard, actRow, delta } from './ui/cards.js';
import { $, $$, val, showErr, sheetOf } from './ui/dom.js';
import { IC, chevL, chevR, calIc } from './ui/icons.js';
import { modals, openModal, closeModal, renderModals, confirmModal, toast, bindHistory } from './ui/modal.js';
import { sparkBars, miniLine, ringSvg, radarSvg, heatSvg, roseSvg } from './ui/svg.js';

onSaveError(() => toast('Sauvegarde impossible : le stockage du navigateur est bloqué ou plein.'));
let deferredInstall = null;

bindHistory();

// ---------- Navigation / structure ----------
function renderNav() {
  $('#nav').innerHTML = `<span class="mark" aria-hidden="true">${IC.mark}</span>` +
    Object.entries(PAGES).map(([k, n]) => `<button class="navb" data-a="nav" data-p="${k}" ${ui.page === k ? 'aria-current="page"' : ''}>${IC[k]}<span>${n}</span></button>`).join('');
}
function pageHead(title, sub = '', right = '') {
  return `<header class="head"><div><div class="crumb">Cadence<i>›</i>${esc(PAGES[ui.page])}</div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="head-r">${right}<button class="icon-btn" data-a="settings" aria-label="Données et réglages">${IC.gear}</button></div></header>`;
}
function render() {
  if (ui.lastToday !== today()) { if (ui.day === ui.lastToday) ui.day = today(); ui.lastToday = today(); }
  renderNav();
  $('#view').className = ui.page === 'stats' ? 'static' : '';
  $('#view').innerHTML = ({ stats: pageStats, curves: pageCurves, today: pageToday, plan: pagePlan, calendar: pageCalendar, pr: pagePR })[ui.page]();
  document.title = `${PAGES[ui.page]} – Cadence`;
  afterRender();
  renderModals();
}
function afterRender() {
  $$('.planform').forEach(updatePreview);
  bindCharts($('#view'));
  bindDist($('#view'));
  if (ui.focus) { const el = $(`[data-card="${ui.focus}"]`); ui.focus = ''; if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}

function periodBar() {
  const { unit, anchor } = ui.per;
  const units = [['week', 'Semaine'], ['month', 'Mois'], ['quarter', 'Trimestre'], ['year', 'Année'], ['all', 'Tout']];
  const isCur = unit === 'all' || periodRange(unit, anchor)[0] === periodRange(unit, today())[0];
  return `<div class="pbar"><div class="seg" role="group" aria-label="Période">${units.map(([k, n]) => `<button data-a="per" data-u="${k}" aria-pressed="${unit === k}">${n}</button>`).join('')}</div>
    ${unit !== 'all' ? `<div class="pnav"><button class="icon-btn" data-a="perNav" data-d="-1" aria-label="Période précédente">${chevL}</button><b>${esc(periodLabel(unit, anchor))}</b><button class="icon-btn" data-a="perNav" data-d="1" aria-label="Période suivante">${chevR}</button></div>${isCur ? '' : '<button class="btn sm" data-a="perToday">Aujourd’hui</button>'}` : ''}</div>`;
}

function pageStats() {
  const { unit, anchor } = ui.per, [rs, re] = periodRange(unit, anchor), c = pstats(rs, re);
  const pr = prevRange(unit, anchor), p = pr ? pstats(pr[0], pr[1]) : null;
  const dl = k => p ? delta(c[k], p[k]) : '';
  const pv = (k, f) => p && p[k] > 0 ? `<span>préc. ${f(p[k])}</span>` : '';
  const sk = streak(), rc = rateOf(c), rp = p ? rateOf(p) : null;
  const bs = makeBuckets(rs, re, unit).slice(-14).map(b => pstats(b.s, b.e));
  const pace = c.pk ? fmtPace(c.pk, c.pt) : '';
  const norm = (k, f) => { const a = c[k], b = p ? p[k] : null; if (b == null) return a > 0 ? .78 : 0; const m = Math.max(a, b); return m ? a / m : 0; };
  const normP = k => { if (!p) return null; const m = Math.max(c[k], p[k]); return m ? p[k] / m : 0; };
  const fAvg = s => s.fn ? s.fs / s.fn / 5 : 0;
  const axes = [
    { k: 'sess', n: 'Séances', t: String(c.done), c: norm('done'), p: normP('done') },
    { k: 'sess', n: 'Régularité', t: rc != null ? Math.round(rc * 100) + ' %' : '–', c: rc || 0, p: p ? (rp || 0) : null },
    { k: 'km', n: 'Kilomètres', t: nf(Math.round(c.km)) + ' km', c: norm('km'), p: normP('km') },
    { k: 'dplus', n: 'Dénivelé', t: nf(Math.round(c.dplus)) + ' m', c: norm('dplus'), p: normP('dplus') },
    { k: 'kg', n: 'Charges', t: nf(Math.round(c.kg)) + ' kg', c: norm('kg'), p: normP('kg') },
    { k: 'feel', n: 'Ressenti', t: c.fn ? nf(Math.round(c.fs / c.fn * 10) / 10) + ' / 5' : '–', c: fAvg(c), p: p ? fAvg(p) : null }
  ];
  const tile = (a, k, icon, label, num, u, foot, spark) => `<div class="tile panel" style="--a:${a}" role="button" tabindex="0" data-a="detail" data-k="${k}" aria-label="${label} : détails"><div class="th">${IC[icon].replace('<svg', '<svg class="ti"')}<span>${label}</span><span class="go">${IC.out}</span></div><strong class="tn">${num}${u ? `<small>${u}</small>` : ''}</strong><div class="tf">${foot}</div>${spark}</div>`;
  const recent = db.sessions.filter(s => s.done).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 8);
  const rec = `<section class="rec panel"><h2>Activité récente<span>${recent.length ? 'dernières séances' : ''}</span></h2><div class="ritems">${recent.length ? recent.map(s => { const a = act(s.actId); return `<div class="ritem" style="--c:${a.color}" role="button" tabindex="0" data-a="openDay" data-d="${s.date}"><span class="gl"><i></i></span><div><b>${esc(a.name)}</b><small>${esc(sessSummary(s))} · ${esc(shortDate(s.date))}</small></div><span class="go">${IC.out}</span></div>`; }).join('') : `<div class="empty" style="padding:20px 10px">Aucune séance validée.<button class="btn sm" data-a="nav" data-p="plan">Planifier</button></div>`}</div></section>`;
  const feelAvg = c.fn ? nf(Math.round(c.fs / c.fn * 10) / 10) : '–';
  return pageHead('Stats', 'Tes chiffres clés') + periodBar() + `<div class="cock">
    <section class="hero panel">
      <div class="hleg"><span style="--c:#F5B547"><i></i>Cette période</span>${p ? '<span style="--c:#F0541E"><i></i>Précédente</span>' : ''}</div>
      <div class="hcore" role="button" tabindex="0" data-a="detail" data-k="sess" aria-label="Séances réalisées : détails"><div class="hn">${c.done}<small>/ ${c.n}</small></div><div class="ht"><span>séances réalisées</span><span><b>${rc != null ? Math.round(rc * 100) + ' %' : '–'}</b> tenues ${dl('done')}</span></div></div>
      <div class="radar">${radarSvg(axes)}</div>
    </section>
    ${tile('km', 'km', 'route', 'Kilomètres', nf(Math.round(c.km * 10) / 10), 'km', dl('km') + pv('km', v => nf(Math.round(v))), sparkBars(bs.map(b => b.km)))}
    ${tile('time', 'time', 'clock', 'Temps chronométré', c.time ? fmtDur(c.time) : '0 min', '', (pace ? `<span>allure ${pace} /km</span>` : '') + dl('time'), sparkBars(bs.map(b => b.time)))}
    ${tile('dp', 'dplus', 'mountain', 'Dénivelé positif', nf(Math.round(c.dplus)), 'm', dl('dplus') + pv('dplus', v => nf(Math.round(v))), sparkBars(bs.map(b => b.dplus)))}
    ${tile('kg', 'kg', 'dumbbell', 'Charges soulevées', nf(Math.round(c.kg)), 'kg', dl('kg') + (c.kg ? '<span>séries × reps × kg</span>' : ''), sparkBars(bs.map(b => b.kg)))}
    <div class="chips panel">
      <div class="chp" role="button" tabindex="0" data-a="detail" data-k="sess"><span class="cl">Régularité</span><div style="display:flex;align-items:center;gap:8px">${ringSvg(rc)}<strong>${rc != null ? Math.round(rc * 100) : '–'}<small>%</small></strong></div></div>
      <div class="chp" role="button" tabindex="0" data-a="detail" data-k="streak"><span class="cl">${IC.flame.replace('<svg', '<svg class="ci"')}Série</span><strong>${sk.cur}<small>sem.</small></strong></div>
      <div class="chp" role="button" tabindex="0" data-a="detail" data-k="feel"><span class="cl">${IC.face.replace('<svg', '<svg class="ci"')}Ressenti</span><strong>${feelAvg}<small>/ 5</small></strong></div>
    </div>
    <section class="heat panel"><div class="heat-h"><span><b>Régularité</b> · 20 dernières semaines</span><span class="hlg">moins <i style="background:rgba(255,255,255,.07)"></i><i style="background:#8c3416"></i><i style="background:#F0541E"></i><i style="background:#F5B547"></i> plus</span></div>${heatSvg()}</section>
    ${rec}
  </div>`;
}

// =====================================================================
// MOTEUR DE COURBES
// =====================================================================
const chartStore = {};
// o : { rs, re, series:[{name,color,dashed,pts:[{d,v}]}], fmt, zero, fixed, label }
function lineChart(id, o) {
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
function bindCharts(root = document) {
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
      A.openDay({ dataset: { d: best } });
    });
  });
}

// ---- Distribution (barres empilées) ----
let distCtx = null;
function buildDist(rs, re, unit, ss) {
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
  g += `<rect class="hov" x="0" y="${mt}" width="0" height="${ih}" fill="#fff" opacity=".07" rx="6" style="display:none"/>`;
  distCtx = { W, ml, iw, n, slot, data };
  const lg = acts.map(a => `<span><i class="dot" style="--c:${a.color}"></i>${esc(a.name)}</span>`).join('');
  return `<div class="distbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Séances réalisées par ${unit === 'week' ? 'jour' : 'semaine'}">${g}</svg><div class="tip" hidden></div></div><div class="lgline">${lg}</div>`;
}
function bindDist(root = document) {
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

const CH = [
  ['km', p => `Kilomètres par ${p}`], ['pace', () => 'Allure par sortie'], ['load', () => 'Progression des charges'], ['vol', p => `Volume soulevé par ${p}`],
  ['dplus', p => `Dénivelé + par ${p}`], ['feel', () => 'Ressenti moyen'], ['rose', () => 'Jours d’entraînement'], ['dist', () => 'Séances réalisées']
];
function cx() {
  const { unit, anchor } = ui.per, [rs, re] = periodRange(unit, anchor);
  return { unit, rs, re, ss: db.sessions.filter(s => s.date >= rs && s.date <= re), buckets: makeBuckets(rs, re, unit), per: unit === 'week' ? 'jour' : 'semaine',
    dacts: db.activities.filter(a => a.type === 'distance'), pacts: db.activities.filter(a => a.type === 'perf') };
}
function curveCtl(id) {
  if (id === 'km') return `<div class="btns"><button class="chipbtn" data-a="chartOpt" data-k="cumul" aria-pressed="${ui.chart.cumul}">Cumul</button><button class="chipbtn" data-a="chartOpt" data-k="planned" aria-pressed="${ui.chart.planned}">Prévu</button></div>`;
  if (id === 'load' && exoIndex().size) return `<div class="seg">${Object.entries(EXM).map(([k, n]) => `<button data-a="exMet" data-k="${k}" aria-pressed="${ui.ex.met === k}">${n}</button>`).join('')}</div>`;
  return '';
}
function curveBody(id, pid) {
  const { unit, rs, re, ss, buckets, per, dacts, pacts } = cx(), cid = pid + id;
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
    const series = dacts.map(a => {
      const by = new Map();
      ss.filter(s => s.done && s.actId === a.id && s.result && s.result.km && s.result.time).forEach(s => { const o = by.get(s.date) || { k: 0, t: 0 }; o.k += s.result.km; o.t += s.result.time; by.set(s.date, o); });
      return { name: a.name, color: a.color, pts: [...by].map(([d, o]) => ({ d, v: o.t / o.k })) };
    });
    const ch = lineChart(cid, { rs, re, series, zero: false, fmt: v => fmtClock(v) + ' /km', label: 'Allure par sortie' });
    return ch ? ch + '<p class="hint" style="margin-top:8px">Plus la courbe descend, plus tu vas vite.</p>' : nodata('Aucune sortie avec distance et temps sur cette période.');
  }
  if (id === 'load') {
    const idx = exoIndex();
    if (!idx.size) return nodata('Aucune charge enregistrée. Renseigne un exercice avec sa charge en validant une séance « Perf / exos ».');
    const keys = [...idx.keys()].sort((a, b) => idx.get(b).rows.length - idx.get(a).rows.length);
    const key = idx.has(ui.ex.key) ? ui.ex.key : keys[0], ex = idx.get(key), met = ui.ex.met, by = new Map();
    ex.rows.filter(r => r.date >= rs && r.date <= re).forEach(r => {
      const v = met === 'vol' ? exoKg(r.e) : met === 'rm' ? r.e.k * (1 + (r.e.r || 1) / 30) : r.e.k;
      by.set(r.date, met === 'vol' ? (by.get(r.date) || 0) + v : Math.max(by.get(r.date) || 0, v));
    });
    const chart = lineChart(cid, { rs, re, series: [{ name: ex.name, color: act(ex.rows[0].actId).color, pts: [...by].map(([d, v]) => ({ d, v })) }], zero: met === 'vol', fmt: v => nf(Math.round(v * 10) / 10) + ' kg', label: `${EXM[met]} pour ${ex.name}` }) || nodata('Aucune donnée pour cet exercice sur cette période.');
    return `<div class="exsel">${keys.map(k => `<button class="chipbtn" data-a="exSel" data-k="${esc(k)}" aria-pressed="${k === key}">${esc(idx.get(k).name)}</button>`).join('')}</div>${chart}${met === 'rm' ? '<p class="hint" style="margin-top:8px">Estimation de la charge maximale sur 1 répétition (formule d’Epley).</p>' : ''}`;
  }
  if (id === 'vol') {
    const exoSum = s => ((s.result && s.result.exos) || []).reduce((t, e) => t + exoKg(e), 0);
    const series = pacts.map(a => ({ name: a.name, color: a.color, pts: bucketPts(buckets, db.sessions.filter(s => s.done && s.actId === a.id), exoSum, false, true) })).filter(s => s.pts.some(p => p.v));
    return lineChart(cid, { rs, re, series, fmt: v => nf(Math.round(v)) + ' kg', label: `Volume soulevé par ${per}` }) || nodata('Aucune charge soulevée sur cette période.');
  }
  if (id === 'dplus') {
    const series = dacts.map(a => ({ name: a.name, color: a.color, pts: bucketPts(buckets, db.sessions.filter(s => s.done && s.actId === a.id), s => (s.result && s.result.dplus) || 0, false, true) })).filter(s => s.pts.some(p => p.v));
    return lineChart(cid, { rs, re, series, fmt: v => nf(Math.round(v)) + ' m', label: `Dénivelé positif par ${per}` }) || nodata('Aucun dénivelé enregistré sur cette période.');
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
function pageCurves() {
  Object.keys(chartStore).forEach(k => delete chartStore[k]);
  const { per } = cx();
  return pageHead('Courbes', 'L’évolution de tes activités') + periodBar() + `<div class="chgrid">${CH.map(([id, t]) =>
    `<section class="card" data-card="${id}"><div class="chart-h"><h2>${t(per)}</h2><div class="ctl">${curveCtl(id)}<button class="icon-btn sm" data-a="detail" data-k="chart" data-v="${id}" aria-label="Explorer : ${esc(t(per))}">${IC.expand}</button></div></div>${curveBody(id, '')}</section>`).join('')}</div>`;
}

// =====================================================================
// MINI-PAGES FLOTTANTES (détail d’une vignette)
// =====================================================================
const PER = () => { const { unit, anchor } = ui.per, [rs, re] = periodRange(unit, anchor); return { unit, anchor, rs, re, ss: db.sessions.filter(s => s.date >= rs && s.date <= re) }; };

function detailSpec(k, v) {
  const { unit, anchor, rs, re, ss } = PER(), c = pstats(rs, re), lbl = periodLabel(unit, anchor);
  const done = ss.filter(s => s.done && s.result), dist = done.filter(s => typeOf(s.actId) === 'distance');
  const weeks = Math.max(1, (dn(re < today() ? re : today()) - dn(rs) + 1) / 7);
  const bks = makeBuckets(rs, re, unit).slice(-16), spark = fn => `<div class="pbox">${sparkBars(bks.map(b => fn(pstats(b.s, b.e))), 'sparkp') || '<p class="hint">Pas assez de données.</p>'}</div>`;
  const perTxt = unit === 'week' ? 'par jour' : 'par semaine';

  if (k === 'sess') {
    const past = c.done + c.missed, rate = past ? Math.round(c.done / past * 100) : null;
    const cnt = weekdayCounts(ss), tot = cnt.map(a => a.reduce((t, x) => t + x.v, 0)), best = tot.indexOf(Math.max(...tot));
    const rows = [...c.byAct].sort((a, b) => b[1] - a[1]).map(([id, n]) => actRow(id, n, c.done, `${n} réalisée${n > 1 ? 's' : ''}`)).join('');
    const miss = ss.filter(s => status(s) === 'missed').sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 6);
    return { t: 'Séances réalisées', s: lbl, ic: 'check',
      body: KP([['Réalisées', c.done], ['Prévues', c.n, `${c.todo} à venir`], ['Tenues', rate != null ? rate + ' %' : '–', 'sur les séances passées'], ['Non réalisées', c.missed]]) +
        (c.done ? SEC('Quand t’entraînes-tu ?', `<div class="two pbox"><div>${roseSvg(cnt)}</div><div class="sec"><p>Jour le plus actif : <b>${DOWL[best]}</b> (${tot[best]} séance${tot[best] > 1 ? 's' : ''}).</p><p class="hint">Fréquence : ${fm(c.done / weeks)} séance${c.done / weeks >= 1.5 ? 's' : ''} par semaine.</p></div></div>`) + SEC('Par activité (touche pour détailler)', `<div class="alist">${rows}</div>`) : nodata('Aucune séance réalisée sur cette période.')) +
        (miss.length ? SEC('Séances non réalisées', TBL('1fr 1.4fr', ['Date', 'Activité'], miss.map(s => TR([esc(shortY(s.date)), esc(act(s.actId).name)], s.date)))) : ''),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dist"') + goBtn('Calendrier', 'data-p="calendar"') };
  }
  if (k === 'km') {
    const km = dist.reduce((t, s) => t + (s.result.km || 0), 0), withKm = dist.filter(s => s.result.km), top = withKm.slice().sort((a, b) => b.result.km - a.result.km);
    const pk = dist.filter(s => s.result.km && s.result.time), pace = pk.length ? fmtPace(pk.reduce((t, s) => t + s.result.km, 0), pk.reduce((t, s) => t + s.result.time, 0)) : '–';
    return { t: 'Kilomètres', s: lbl, ic: 'route',
      body: KP([['Total', fm(km), 'km parcourus'], ['Sorties', withKm.length], ['Moyenne', withKm.length ? fm(km / withKm.length) : '–', 'km par sortie'], ['Plus longue', top[0] ? fm(top[0].result.km) : '–', 'km'], ['Allure moyenne', pace, '/km'], ['Rythme', fm(km / weeks), 'km par semaine']]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.km)) +
        (top.length ? SEC('Plus longues sorties', TBL('1.2fr 1fr 1fr 1fr', ['Date', 'Distance', 'Temps', 'Allure'], top.slice(0, 6).map(s => TR([esc(shortY(s.date)), fm(s.result.km) + ' km', s.result.time ? fmtClock(s.result.time) : '–', s.result.time ? fmtPace(s.result.km, s.result.time) : '–'], s.date)))) : nodata('Aucune sortie chronométrée sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="km"') + goBtn('Allure', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'time') {
    const withT = dist.filter(s => s.result.time), tot = withT.reduce((t, s) => t + s.result.time, 0), top = withT.slice().sort((a, b) => b.result.time - a.result.time);
    const by = new Map(); withT.forEach(s => by.set(s.actId, (by.get(s.actId) || 0) + s.result.time));
    return { t: 'Temps chronométré', s: lbl, ic: 'clock',
      body: KP([['Total', tot ? fmtDur(tot) : '0 min'], ['Séances', withT.length, 'avec un temps'], ['Moyenne', withT.length ? fmtDur(tot / withT.length) : '–', 'par séance'], ['Plus longue', top[0] ? fmtDur(top[0].result.time) : '–']]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.time)) +
        (by.size ? SEC('Par activité', `<div class="alist">${[...by].sort((a, b) => b[1] - a[1]).map(([id, t]) => actRow(id, t, tot, fmtDur(t))).join('')}</div>`) : '') +
        (top.length ? SEC('Séances les plus longues', TBL('1.2fr 1fr 1fr', ['Date', 'Durée', 'Distance'], top.slice(0, 5).map(s => TR([esc(shortY(s.date)), fmtClock(s.result.time), s.result.km ? fm(s.result.km) + ' km' : '–'], s.date)))) : nodata('Aucun temps enregistré sur cette période.')),
      foot: goBtn('Voir les courbes', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'dplus') {
    const withD = dist.filter(s => s.result.dplus > 0), tot = withD.reduce((t, s) => t + s.result.dplus, 0), top = withD.slice().sort((a, b) => b.result.dplus - a.result.dplus);
    const kmD = withD.reduce((t, s) => t + (s.result.km || 0), 0);
    return { t: 'Dénivelé positif', s: lbl, ic: 'mountain',
      body: KP([['Total', nf(Math.round(tot)), 'm de D+'], ['Sorties avec D+', withD.length], ['Moyenne', withD.length ? nf(Math.round(tot / withD.length)) : '–', 'm par sortie'], ['Record', top[0] ? nf(top[0].result.dplus) : '–', 'm'], ['Pente moyenne', kmD ? fm(tot / kmD) : '–', 'm de D+ par km']]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.dplus)) +
        (top.length ? SEC('Plus gros dénivelés', TBL('1.2fr 1fr 1fr 1fr', ['Date', 'D+', 'Distance', 'D+ / km'], top.slice(0, 6).map(s => TR([esc(shortY(s.date)), nf(s.result.dplus) + ' m', s.result.km ? fm(s.result.km) + ' km' : '–', s.result.km ? fm(s.result.dplus / s.result.km) : '–'], s.date)))) : nodata('Aucun dénivelé enregistré sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dplus"') + goBtn('Records de D+', 'data-p="pr"') };
  }
  if (k === 'kg') {
    const ex = new Map();
    done.filter(s => typeOf(s.actId) === 'perf').forEach(s => (s.result.exos || []).forEach(e => {
      if (!e.n) return; const key = e.n.trim().toLowerCase(), o = ex.get(key) || { n: e.n.trim(), vol: 0, max: 0, sets: 0, days: new Set() };
      o.vol += exoKg(e); o.max = Math.max(o.max, e.k || 0); o.sets += e.s || (e.r ? 1 : 0); o.days.add(s.date); ex.set(key, o);
    }));
    const rows = [...ex].filter(([, o]) => o.vol > 0 || o.max > 0).sort((a, b) => b[1].vol - a[1].vol), nsess = done.filter(s => typeOf(s.actId) === 'perf').length;
    return { t: 'Charges soulevées', s: lbl, ic: 'dumbbell',
      body: KP([['Volume total', nf(Math.round(c.kg)), 'kg (séries × reps × kg)'], ['Séances de force', nsess], ['Moyenne', nsess ? nf(Math.round(c.kg / nsess)) : '–', 'kg par séance'], ['Exercices', rows.length]]) +
        SEC(`Évolution ${perTxt}`, spark(s => s.kg)) +
        (rows.length ? SEC('Par exercice (touche pour détailler)', `<div class="tbl" style="--cols:1.4fr 1fr 1fr .8fr"><div class="tr th"><span>Exercice</span><span>Volume</span><span>Charge max</span><span>Séries</span></div>${rows.map(([key, o]) => `<div class="tr lnkrow" role="button" tabindex="0" data-a="detail" data-k="exo" data-v="${esc(key)}"><span><b>${esc(o.n)}</b></span><span>${nf(Math.round(o.vol))} kg</span><span>${o.max ? nf(o.max) + ' kg' : '–'}</span><span>${o.sets}</span></div>`).join('')}</div>`) : nodata('Aucune charge saisie sur cette période.')),
      foot: goBtn('Progression des charges', 'data-p="curves" data-f="load"') + goBtn('Records de charge', 'data-p="pr"') };
  }
  if (k === 'streak') {
    const sk = streak(), th = startOfWeek(today()), cells = [];
    for (let i = 15; i >= 0; i--) { const w = addDays(th, -7 * i); cells.push(`<i class="${sk.wk.has(w) ? 'on' : ''} ${i === 0 ? 'cur' : ''}" title="Semaine du ${esc(shortDate(w))}">${parse(w).getDate()}</i>`); }
    const thisWeek = db.sessions.filter(s => s.done && s.date >= th && s.date <= addDays(th, 6)).length;
    return { t: 'Série de semaines', s: 'Au moins une séance validée par semaine', ic: 'flame',
      body: KP([['Série en cours', sk.cur, 'semaines'], ['Record', sk.best, 'semaines'], ['Semaines actives', sk.wk.size, 'au total'], ['Cette semaine', thisWeek, 'séance' + (thisWeek > 1 ? 's' : '') + ' validée' + (thisWeek > 1 ? 's' : '')]]) +
        SEC('16 dernières semaines (jour du lundi)', `<div class="pbox"><div class="wk">${cells.join('')}</div></div>`) +
        `<p class="${thisWeek ? 'mute' : ''}">${thisWeek ? 'La série est assurée pour cette semaine.' : 'Aucune séance validée cette semaine : valide-en une avant dimanche pour prolonger ta série.'}</p>`,
      foot: goBtn('Valider une séance', `data-p="today" data-d="${today()}"`, 'pri') };
  }
  if (k === 'feel') {
    const fs = done.filter(s => s.result.feeling), h = [0, 0, 0, 0, 0]; fs.forEach(s => h[s.result.feeling - 1]++);
    const mx = Math.max(1, ...h), by = new Map(); fs.forEach(s => { const o = by.get(s.actId) || { t: 0, n: 0 }; o.t += s.result.feeling; o.n++; by.set(s.actId, o); });
    return { t: 'Ressenti', s: lbl, ic: 'face',
      body: KP([['Moyenne', c.fn ? fm(c.fs / c.fn) : '–', 'sur 5'], ['Avis saisis', c.fn], ['Séances difficiles', h[0] + h[1], 'ressenti 1 ou 2'], ['Séances au top', h[3] + h[4], 'ressenti 4 ou 5']]) +
        (fs.length ? SEC('Répartition', `<div class="pbox"><div class="hist">${h.map((n, i) => `<div><em style="font-style:normal">${n}</em><i style="height:${n / mx * 85}%"></i><span>${FEEL[i][0]}</span></div>`).join('')}</div></div>`) +
          SEC('Moyenne par activité', `<div class="alist">${[...by].map(([id, o]) => actRow(id, o.t / o.n, 5, fm(o.t / o.n) + ' / 5')).join('')}</div>`) +
          SEC('Derniers avis', TBL('1.1fr 1.2fr 1fr', ['Date', 'Activité', 'Ressenti'], fs.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 6).map(s => TR([esc(shortY(s.date)), esc(act(s.actId).name), `${FEEL[s.result.feeling - 1][0]} ${FEEL[s.result.feeling - 1][1]}`], s.date)))) : nodata('Aucun ressenti saisi sur cette période.')),
      foot: goBtn('Voir la courbe', 'data-p="curves" data-f="feel"') };
  }
  if (k === 'act') {
    const a = getA(v); if (!a) return { t: 'Activité supprimée', s: '', ic: 'stats', body: nodata('Cette activité n’existe plus.') };
    const all = db.sessions.filter(s => s.actId === a.id), alld = all.filter(s => s.done), inP = ss.filter(s => s.actId === a.id), td = today();
    const next = all.filter(s => !s.done && s.date >= td).sort((x, y) => x.date < y.date ? -1 : 1)[0], last = alld.slice().sort((x, y) => x.date < y.date ? 1 : -1)[0];
    const kp = [['Réalisées', inP.filter(s => s.done).length, `sur ${inP.length} prévues · ${lbl}`], ['Au total', alld.length, 'séances validées'], ['Fréquence', gapTxt(avgGap(alld.map(s => s.date))), 'entre deux séances'], ['Dernière', last ? shortDate(last.date) : '–', next ? 'prochaine : ' + shortDate(next.date) : 'rien de prévu']];
    if (a.type === 'distance') { const t = pstats(rs, re); kp.push(['Km sur la période', fm(t.km), 'km'], ['Allure moyenne', t.pk ? fmtPace(t.pk, t.pt) : '–', '/km']); }
    if (a.type === 'perf') { let kg = 0; inP.filter(s => s.done && s.result).forEach(s => (s.result.exos || []).forEach(e => kg += exoKg(e))); kp.push(['Volume sur la période', nf(Math.round(kg)), 'kg']); }
    if (a.type === 'qty') kp.push(['Quantité sur la période', nf(inP.filter(s => s.done && s.result).reduce((t, s) => t + (s.result.qty || 0), 0))]);
    const cnt = weekdayCounts(alld);
    return { t: a.name, s: `${TYPES[a.type]} · toute la période d’utilisation`, ic: a.type === 'perf' ? 'dumbbell' : a.type === 'distance' ? 'route' : 'check',
      body: KP(kp) + (alld.length ? SEC('Jours habituels', `<div class="pbox"><div class="two"><div>${roseSvg(cnt)}</div><p class="hint">Plus le secteur est long, plus tu fais cette activité ce jour-là.</p></div></div>`) +
        SEC('Dernières séances', TBL('1fr 2fr', ['Date', 'Résultat'], alld.slice().sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 8).map(s => TR([esc(shortY(s.date)), esc(sessSummary(s))], s.date)))) : nodata('Aucune séance validée pour cette activité.')),
      foot: `<button class="btn ghost" data-a="editAct" data-id="${a.id}">Modifier l’activité</button>` + goBtn('Calendrier', 'data-p="calendar"') };
  }
  if (k === 'exo') {
    const ex = exoIndex().get(v); if (!ex) return { t: 'Exercice', s: '', ic: 'dumbbell', body: nodata('Aucune donnée pour cet exercice.') };
    const by = new Map();
    ex.rows.forEach(r => { const o = by.get(r.date) || { max: 0, vol: 0 }; o.max = Math.max(o.max, r.e.k); o.vol += exoKg(r.e); by.set(r.date, o); });
    const dates = [...by.keys()].sort(), pts = dates.map(d => ({ d, v: by.get(d).max })), ks = ex.rows.map(r => r.e.k);
    const maxRow = ex.rows.slice().sort((a, b) => b.e.k - a.e.k || (b.e.r || 0) - (a.e.r || 0))[0], vol = ex.rows.reduce((t, r) => t + exoKg(r.e), 0), g = avgGap(dates);
    const rm = Math.max(...ex.rows.map(r => r.e.k * (1 + (r.e.r || 1) / 30)));
    const delta_ = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : null;
    return { t: ex.name, s: `${dates.length} séance${dates.length > 1 ? 's' : ''} · du ${shortY(dates[0])} au ${shortY(dates[dates.length - 1])}`, ic: 'dumbbell',
      body: KP([['Charge max', nf(maxRow.e.k), `kg · ${shortY(maxRow.date)}`], ['Charge moyenne', fm(ks.reduce((t, x) => t + x, 0) / ks.length), 'kg'], ['1RM estimé', fm(rm), 'kg (Epley)'], ['Volume total', nf(Math.round(vol)), 'kg'], ['Fréquence', gapTxt(g), `entre deux séances (${dates.length} au total)`], ['Évolution', delta_ == null ? '–' : (delta_ > 0 ? '+' : '') + fm(delta_), 'kg depuis la 1re séance']]) +
        SEC('Charge max par séance', `<div class="pbox">${miniLine(pts, x => nf(x) + ' kg')}</div>`) +
        SEC('Toutes les séries', TBL('1.1fr 1fr 1fr 1fr', ['Date', 'Séries × reps', 'Charge', 'Volume'], ex.rows.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 14).map(r => TR([esc(shortY(r.date)), r.e.r != null ? `${r.e.s || 1} × ${r.e.r}` : '–', nf(r.e.k) + ' kg', nf(Math.round(exoKg(r.e))) + ' kg'], r.date)))),
      foot: goBtn('Voir la courbe', `data-p="curves" data-f="load" data-ex="${esc(v)}"`, 'pri') };
  }
  if (k === 'pr') {
    const [aid, T] = String(v).split('|'), a = act(aid), mine = db.sessions.filter(s => s.done && s.result && s.actId === aid);
    if (T === 'dp') {
      const top = mine.filter(s => s.result.dplus > 0).sort((x, y) => y.result.dplus - x.result.dplus);
      return { t: 'Record de dénivelé', s: a.name, ic: 'mountain',
        body: top.length ? KP([['Record', nf(top[0].result.dplus), `m · ${shortY(top[0].date)}`], ['Sorties avec D+', top.length], ['Moyenne', nf(Math.round(top.reduce((t, s) => t + s.result.dplus, 0) / top.length)), 'm']]) +
          SEC('Classement', TBL('.6fr 1.2fr 1fr 1fr', ['#', 'Date', 'D+', 'Distance'], top.slice(0, 10).map((s, i) => TR([i + 1, esc(shortY(s.date)), nf(s.result.dplus) + ' m', s.result.km ? fm(s.result.km) + ' km' : '–'], s.date)))) : nodata('Aucun dénivelé enregistré.'),
        foot: goBtn('Voir la courbe', 'data-p="curves" data-f="dplus"') };
    }
    const t = +T, q = mine.filter(s => s.result.km >= t && s.result.km <= t * 1.1 && s.result.time).map(s => ({ s, eq: s.result.time * t / s.result.km })).sort((x, y) => x.eq - y.eq);
    return { t: `Record ${t} km`, s: a.name, ic: 'pr',
      body: q.length ? KP([['Record', fmtClock(q[0].eq), `${fmtPace(t, q[0].eq)} /km`], ['Sorties qualifiées', q.length], ['Date du record', shortDate(q[0].s.date), String(parse(q[0].s.date).getFullYear())], ['Progression', q.length > 1 ? fmtClock(Math.abs(q[q.length - 1].eq - q[0].eq)) : '–', q.length > 1 ? 'entre ta pire et ta meilleure' : '']]) +
        SEC('Classement des sorties', TBL('.5fr 1.1fr 1fr 1fr 1fr', ['#', 'Date', 'Distance', 'Temps', 'Pour ' + t + ' km'], q.slice(0, 10).map((o, i) => TR([i + 1, esc(shortY(o.s.date)), fm(o.s.result.km) + ' km', fmtClock(o.s.result.time), fmtClock(o.eq)], o.s.date)))) +
        SEC('Évolution des temps', `<div class="pbox">${miniLine(q.slice().sort((x, y) => x.s.date < y.s.date ? -1 : 1).map(o => ({ d: o.s.date, v: o.eq })), x => fmtClock(x))}</div>`) +
        '<p class="hint">Une sortie compte si sa distance est comprise entre le palier et +10 % ; le temps est ramené au palier au prorata.</p>' : nodata(`Aucune sortie chronométrée entre ${t} et ${fm(t * 1.1)} km pour le moment.`),
      foot: goBtn('Voir l’allure', 'data-p="curves" data-f="pace"') };
  }
  if (k === 'chart') {
    const meta = CH.find(x => x[0] === v); if (!meta) return { t: 'Courbe', s: '', ic: 'curves', body: '' };
    const body = curveBody(v, 'p-'), st = chartStore['p-' + v];
    let stats = '';
    if (st) stats = SEC('Chiffres clés de la courbe', TBL('1.4fr 1fr 1fr 1fr 1fr', ['Série', 'Min', 'Max', 'Moyenne', 'Évolution'], st.series.filter(s => !s.dashed).map(s => {
      const vs = s.pts.map(p => p.v), a = vs[0], b = vs[vs.length - 1], ev = vs.length > 1 && a ? Math.round((b - a) / Math.abs(a) * 100) : null;
      return TR([`<i class="dot" style="--c:${s.color}"></i> ${esc(s.name)}`, st.fmt(Math.min(...vs)), st.fmt(Math.max(...vs)), st.fmt(vs.reduce((t, x) => t + x, 0) / vs.length), ev == null ? '–' : `${ev > 0 ? '↗ +' : ev < 0 ? '↘ −' : ''}${Math.abs(ev)} %`]);
    }))) + '<p class="hint">Touche un point de la courbe pour ouvrir le jour correspondant.</p>';
    return { t: meta[1](cx().per), s: lbl, ic: 'curves', body: `<div class="ctl chart-h" style="justify-content:flex-start">${curveCtl(v)}</div><div class="pbox">${body}</div>${stats}`,
      foot: goBtn('Voir les chiffres', 'data-p="stats"') + goBtn('Ouvrir dans Courbes', `data-p="curves" data-f="${v}"`, 'pri') };
  }
  return { t: 'Détail', s: '', ic: 'stats', body: '' };
}
function detailModal(k, v) {
  return {
    build() {
      const d = detailSpec(k, v);
      return `<div class="mh"><div class="gl">${IC[d.ic] || IC.stats}</div><div><h2>${esc(d.t)}</h2><p>${esc(d.s)}</p></div><button class="icon-btn" data-a="close" aria-label="Fermer">${IC.x}</button></div>${d.body}${d.foot ? `<div class="mfoot">${d.foot}</div>` : ''}`;
    },
    mount(sheet) { bindCharts(sheet); bindDist(sheet); }
  };
}

// =====================================================================
// PAGE 2 – ACTIVITÉ DU JOUR
// =====================================================================
function pageToday() {
  const d = ui.day, list = byDate().get(d) || [], isT = d === today();
  const done = list.filter(s => s.done).length;
  const nav = `<div class="daynav">
    <button class="icon-btn" data-a="dayNav" data-d="-1" aria-label="Jour précédent">${chevL}</button>
    <button class="icon-btn" data-a="showPicker" aria-label="Choisir une date">${calIc}</button>
    <span class="pickwrap"><input type="date" id="dp" value="${d}" data-c="dayPick" tabindex="-1" aria-hidden="true"></span>
    <button class="icon-btn" data-a="dayNav" data-d="1" aria-label="Jour suivant">${chevR}</button>
    ${isT ? '' : '<button class="btn" data-a="dayToday">Aujourd’hui</button>'}</div>`;
  const dt = parse(d);
  const head = `<header class="head" style="margin-bottom:10px"><div style="flex:1"></div><div class="head-r"><button class="icon-btn" data-a="settings" aria-label="Données et réglages">${IC.gear}</button></div></header>
    <div class="dayhead"><div><h1 class="dayname">${cap(DOWL[dow(d)])}</h1><p class="daydate">${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}${isT ? ' · aujourd’hui' : ''}</p></div>${nav}</div>`;
  let body;
  if (!db.activities.length) body = `<div class="empty"><span>Tu n’as pas encore créé d’activité.</span><button class="btn pri" data-a="nav" data-p="plan">Commencer dans Planifier</button></div>`;
  else if (!list.length) body = `<div class="empty"><span>Rien de prévu ce jour-là.</span><button class="btn pri" data-a="add" data-d="${d}">Ajouter une séance</button></div>`;
  else body = `<p class="mute" style="margin-bottom:12px">${list.length} séance${list.length > 1 ? 's' : ''} prévue${list.length > 1 ? 's' : ''} · ${done} validée${done > 1 ? 's' : ''}</p>
    <div class="scards">${list.map(s => sessionCard(s, 'today')).join('')}</div><button class="btn" data-a="add" data-d="${d}">＋ Ajouter une séance ce jour</button>`;
  return head + body;
}
function validateModal(id) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const a = act(s.actId), r = s.result || {};
      const km = r.km != null ? r.km : (s.km != null ? s.km : '');
      const exos = (r.exos && r.exos.length) ? r.exos : [{ n: '' }];
      const names = [...new Set(db.sessions.flatMap(x => (x.result && x.result.exos) || []).map(e => e.n).filter(Boolean))];
      const cm = v => v == null ? '' : esc(String(v).replace('.', ','));
      let fields = '';
      if (a.type === 'distance') fields += `<div class="row2"><label class="f"><span>Nombre de km</span><input name="km" inputmode="decimal" autocomplete="off" placeholder="Ex. 10,5" value="${cm(km)}"></label>
        <label class="f"><span>Temps réalisé</span><input name="time" inputmode="numeric" autocomplete="off" placeholder="h:mm:ss ou mm:ss" value="${r.time ? fmtClock(r.time) : ''}"></label>
        <label class="f"><span>Dénivelé + (m)</span><input name="dplus" inputmode="decimal" autocomplete="off" placeholder="Ex. 250" value="${cm(r.dplus)}"></label>
        <label class="f"><span>Dénivelé − (m)</span><input name="dminus" inputmode="decimal" autocomplete="off" placeholder="Ex. 240" value="${cm(r.dminus)}"></label></div>`;
      if (a.type === 'qty') fields += `<label class="f"><span>Quantité</span><input name="qty" inputmode="numeric" autocomplete="off" placeholder="Ex. 150" value="${r.qty != null ? r.qty : ''}"></label>`;
      if (a.type === 'perf') fields += `<div class="fld"><span class="lbl">Exercices et performances</span><div id="exos">${exos.map(exoRow).join('')}</div><datalist id="exoNames">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button type="button" class="btn sm" data-a="addExo" style="justify-self:start">＋ Ajouter un exercice</button></div>`;
      fields += `<div class="fld"><span class="lbl">Ressenti</span><div class="feel">${FEEL.map((f, i) => `<button type="button" data-a="feel" data-v="${i + 1}" aria-pressed="${r.feeling === i + 1}"><span>${f[0]}</span>${f[1]}</button>`).join('')}</div></div>`;
      fields += `<label class="f"><span>${a.type === 'other' ? 'Détails de la séance' : 'Notes (facultatif)'}</span><textarea name="note" rows="3">${esc(r.note || '')}</textarea></label><p class="err"></p>`;
      return `<div class="mh"><i class="dot" style="--c:${a.color};width:16px;height:16px"></i><div><h2>${s.done ? 'Modifier les données' : 'Valider la séance'}</h2><p>${esc(a.name)} · ${esc(longDate(s.date))}</p></div></div>
        ${s.info ? `<details class="plan"><summary>Séance prévue</summary><p>${esc(s.info)}</p></details>` : ''}
        <div class="stack" data-id="${id}">${fields}</div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="confirmValidate" data-id="${id}">${s.done ? 'Enregistrer' : 'Valider'}</button></div>`;
    }
  };
}
function exoRow(e) {
  const c = v => v == null ? '' : esc(String(v).replace('.', ','));
  return `<div class="exo"><input name="en" list="exoNames" placeholder="Nom de l’exercice" aria-label="Nom de l’exercice" autocomplete="off" value="${esc(e.n || '')}">
    <button type="button" class="icon-btn" data-a="rmExo" aria-label="Retirer l’exercice">×</button>
    <input name="es" inputmode="numeric" placeholder="Séries" aria-label="Nombre de séries" autocomplete="off" value="${c(e.s)}">
    <input name="er" inputmode="numeric" placeholder="Répétitions" aria-label="Nombre de répétitions" autocomplete="off" value="${c(e.r)}">
    <input name="ek" inputmode="decimal" placeholder="Charge (kg)" aria-label="Charge en kg" autocomplete="off" value="${c(e.k)}">
    <input type="hidden" name="ep" value="${esc(e.p || '')}"></div>`;
}

// =====================================================================
// PAGE 3 – PLANIFICATION
// =====================================================================
function planForm(date, forceDefaults) {
  const d = ui.pd, t = today();
  const dt = date || t;
  const days = forceDefaults ? [dow(dt)] : d.days;
  const opts = `<option value="">Choisir une activité…</option>` + db.activities.map(a => `<option value="${a.id}" ${a.id === d.actId ? 'selected' : ''}>${esc(a.name)}</option>`).join('') + `<option value="__new">＋ Nouvelle activité…</option>`;
  return `<div class="planform" data-mode="${forceDefaults ? 'single' : d.mode}" data-end="${d.endType}" data-km="${typeOf(d.actId) === 'distance' ? 1 : 0}">
    <label class="f"><span>Activité</span><select name="act" data-c="planAct">${opts}</select></label>
    <div class="fld"><span class="lbl">Fréquence</span><div class="seg"><button type="button" data-a="planMode" data-v="single" aria-pressed="${(forceDefaults ? 'single' : d.mode) === 'single'}">Un seul jour</button><button type="button" data-a="planMode" data-v="rec" aria-pressed="${(forceDefaults ? 'single' : d.mode) === 'rec'}">Récurrente</button></div></div>
    <label class="f only-single"><span>Date</span><input type="date" name="date" value="${dt}"></label>
    <div class="only-rec stack">
      <div class="fld"><span class="lbl">Jours de la semaine</span><div class="days">${DOW.map((n, i) => `<button type="button" class="dbtn" data-a="planDay" data-i="${i}" aria-pressed="${days.includes(i)}">${n}</button>`).join('')}</div></div>
      <div class="row2"><label class="f"><span>À partir du</span><input type="date" name="start" value="${dt}" data-c="planPrev"></label>
        <div class="fld"><span class="lbl">Se termine</span><div class="seg"><button type="button" data-a="planEnd" data-v="weeks" aria-pressed="${d.endType === 'weeks'}">Après X semaines</button><button type="button" data-a="planEnd" data-v="date" aria-pressed="${d.endType === 'date'}">À une date</button></div></div></div>
      <label class="f end-weeks"><span>Nombre de semaines</span><input name="weeks" type="number" min="1" max="104" value="${d.weeks}" data-c="planPrev"></label>
      <label class="f end-date"><span>Date de fin</span><input type="date" name="end" value="${addDays(dt, 55)}" data-c="planPrev"></label>
      <p class="preview" aria-live="polite"></p>
    </div>
    <label class="f only-km"><span>Distance prévue en km (facultatif)</span><input name="km" inputmode="decimal" autocomplete="off" placeholder="Ex. 10"></label>
    <label class="f"><span>Déroulé de la séance (info)</span><textarea name="info" rows="4" placeholder="Ex. 15 min d’échauffement, 6 × 400 m allure 5 km, 10 min de retour au calme"></textarea></label>
    <p class="err"></p>
    <button class="btn pri block" data-a="addSessions">Ajouter au planning</button></div>`;
}
function updatePreview(root) {
  const p = $('.preview', root); if (!p) return;
  if (root.dataset.mode !== 'rec') { p.textContent = ''; return; }
  const dates = recDates(root);
  p.textContent = dates.length ? `→ ${dates.length} séance${dates.length > 1 ? 's' : ''}, du ${shortDate(dates[0])} au ${shortDate(dates[dates.length - 1])}` : '';
}
function recDates(root) {
  const days = $$('.dbtn[aria-pressed="true"]', root).map(b => +b.dataset.i);
  const start = val(root, 'start'); if (!start || !days.length) return [];
  let end;
  if (root.dataset.end === 'weeks') { const w = parseInt(val(root, 'weeks'), 10); if (!w || w < 1) return []; end = addDays(start, Math.min(w, 104) * 7 - 1); }
  else { end = val(root, 'end'); if (!end || end < start) return []; }
  return genDates(start, days, end);
}
function pagePlan() {
  const acts = db.activities.map(a => {
    const n = db.sessions.filter(s => s.actId === a.id).length;
    return `<div class="lrow" style="--c:${a.color}"><i class="dot"></i><div class="grow"><b>${esc(a.name)}</b><small>${TYPES[a.type]} · ${n} séance${n > 1 ? 's' : ''}</small></div><button class="btn sm" data-a="editAct" data-id="${a.id}">Modifier</button></div>`;
  }).join('');
  const series = db.series.map(sr => {
    const ss = db.sessions.filter(s => s.seriesId === sr.id).sort((a, b) => a.date < b.date ? -1 : 1);
    if (!ss.length) return '';
    const a = act(ss[0].actId), dn = sr.days.slice().sort().map(i => DOW[i]).join(' · ');
    const nd = ss.filter(s => s.done).length;
    return `<div class="lrow" style="--c:${a.color}"><i class="dot"></i><div class="grow"><b>${esc(a.name)} · ${dn}</b><small>${shortDate(ss[0].date)} → ${shortDate(ss[ss.length - 1].date)} · ${ss.length} séances (${nd} validée${nd > 1 ? 's' : ''})</small></div>
      <button class="btn sm" data-a="editSeries" data-id="${sr.id}">Modifier</button><button class="btn sm ghost danger" data-a="delSeries" data-id="${sr.id}">Supprimer</button></div>`;
  }).join('');
  return pageHead('Planifier', 'Ajoute des séances à ton planning') +
    `<div class="plangrid"><section class="card"><h2>Nouvelle séance</h2>${planForm()}</section>
     <div class="sect-gap">
       <section class="card"><h2>Mes activités</h2>${acts || '<p class="mute" style="margin-bottom:12px">Aucune activité. Crée la première pour commencer.</p>'}<button class="btn ${db.activities.length ? '' : 'pri'} block" data-a="newAct" style="margin-top:12px">＋ Nouvelle activité</button></section>
       <section class="card"><h2>Séries récurrentes</h2>${series || '<p class="mute">Aucune série pour le moment. Choisis « Récurrente » pour en créer une.</p>'}</section>
     </div></div>`;
}
function actModal(id) {
  return {
    build() {
      const a = id ? getA(id) : null;
      const color = a ? a.color : freeColor(), type = a ? a.type : 'distance';
      return `<div class="mh"><h2>${a ? 'Modifier l’activité' : 'Nouvelle activité'}</h2></div>
        <div class="stack" data-id="${id || ''}">
          <label class="f"><span>Titre</span><input name="name" maxlength="40" autocomplete="off" placeholder="Ex. Course à pied" value="${esc(a ? a.name : '')}"></label>
          <div class="fld"><span class="lbl">Couleur</span><div class="swatches">${PAL.map(c => `<button type="button" class="sw" style="--c:${c}" data-a="pickColor" data-col="${c}" aria-pressed="${c === color}" aria-label="Couleur ${c}"></button>`).join('')}<input type="color" name="pick" value="${color}" data-c="customColor" aria-label="Couleur personnalisée"></div><input type="hidden" name="color" value="${color}"></div>
          <div class="fld"><span class="lbl">Type de données saisies à la validation</span>
            ${Object.keys(TYPES).map(k => `<label class="opt"><input type="radio" name="type" value="${k}" ${k === type ? 'checked' : ''}><span><b>${TYPES[k]}</b><small>${TYPE_HELP[k]}</small></span></label>`).join('')}</div>
          <p class="mute" style="font-size:13px">Le ressenti est demandé pour toutes les activités.</p>
          <p class="err"></p></div>
        <div class="mfoot">${a ? `<button class="btn ghost danger" data-a="delAct" data-id="${id}" style="margin-right:auto">Supprimer</button>` : ''}<button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="saveAct" data-id="${id || ''}">${a ? 'Enregistrer' : 'Créer l’activité'}</button></div>`;
    }
  };
}

// ---------- Modification / suppression d’une séance ----------
function targets(s, scope) {
  if (!s.seriesId || scope === 'one') return [s];
  return db.sessions.filter(x => x.seriesId === s.seriesId && !x.done && (scope === 'all' || x.date >= s.date));
}
function scopeOpts(name, current) {
  return [['one', 'Cette séance uniquement'], ['next', 'Cette séance et les suivantes'], ['all', 'Toute la série']]
    .map(([v, l]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === current ? 'checked' : ''}><span><b>${l}</b></span></label>`).join('');
}
function editModal(id, fixed) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const inSeries = !!s.seriesId, scope = fixed ? 'all' : 'one';
      const opts = db.activities.map(a => `<option value="${a.id}" ${a.id === s.actId ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
      const a = act(s.actId);
      return `<div class="mh"><i class="dot" style="--c:${a.color};width:16px;height:16px"></i><div><h2>${fixed ? 'Modifier la série' : 'Modifier la séance'}</h2><p>${fixed ? 'Les séances déjà validées ne sont pas modifiées.' : esc(longDate(s.date))}</p></div></div>
        <div class="stack planform ef" data-km="${a.type === 'distance' ? 1 : 0}" data-scope="${scope}" data-mode="single" data-end="weeks" data-id="${id}">
          ${inSeries && !fixed ? `<div class="fld"><span class="lbl">Appliquer à</span>${scopeOpts('scope', 'one')}<small class="mute" id="scopeNote" hidden>Les séances déjà validées de la série ne sont pas modifiées.</small></div>` : ''}
          <label class="f"><span>Activité</span><select name="act" data-c="editAct">${opts}</select></label>
          ${fixed ? '' : `<label class="f only-one"><span>Date</span><input type="date" name="date" value="${s.date}"></label>`}
          <label class="f only-km"><span>Distance prévue en km</span><input name="km" inputmode="decimal" autocomplete="off" value="${s.km != null ? esc(String(s.km).replace('.', ',')) : ''}"></label>
          <label class="f"><span>Déroulé de la séance (info)</span><textarea name="info" rows="5">${esc(s.info || '')}</textarea></label>
          <p class="err"></p></div>
        <div class="mfoot"><button class="btn ghost danger" data-a="delS" data-id="${id}" data-fixed="${fixed ? 1 : 0}" style="margin-right:auto">Supprimer</button><button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="saveEdit" data-id="${id}" data-fixed="${fixed ? 1 : 0}">Enregistrer</button></div>`;
    }
  };
}
function delModal(id, fixed) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const a = act(s.actId);
      if (!s.seriesId || fixed) {
        const n = fixed ? targets(s, 'all').length : 1;
        return `<div class="mh"><h2>${fixed ? 'Supprimer la série ?' : 'Supprimer cette séance ?'}</h2></div>
          <p>${fixed ? `${n} séance${n > 1 ? 's' : ''} non validée${n > 1 ? 's' : ''} de « ${esc(a.name)} » ${n > 1 ? 'seront supprimées' : 'sera supprimée'}. Les séances déjà validées sont conservées.` : `« ${esc(a.name)} » du ${esc(longDate(s.date))} sera supprimée${s.done ? ', ainsi que les données saisies' : ''}.`}</p>
          <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn danger" data-a="confirmDel" data-id="${id}" data-fixed="${fixed ? 1 : 0}">Supprimer</button></div>`;
      }
      return `<div class="mh"><h2>Supprimer une séance récurrente</h2></div>
        <div class="stack" data-id="${id}"><div class="fld">${scopeOpts('scope', 'one')}</div><p class="mute" style="font-size:13px">Les séances déjà validées de la série sont conservées.</p></div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn danger" data-a="confirmDel" data-id="${id}" data-fixed="0">Supprimer</button></div>`;
    }
  };
}

function pageCalendar() {
  const { view, y, m } = ui.cal, idx = byDate(), td = today();
  const label = view === 'month' ? `${cap(MONTHS[m])} ${y}` : String(y);
  const bar = `<div class="cbar"><div class="seg"><button data-a="calView" data-v="month" aria-pressed="${view === 'month'}">Mensuel</button><button data-a="calView" data-v="year" aria-pressed="${view === 'year'}">Annuel</button></div>
    <div class="pnav"><button class="icon-btn" data-a="calNav" data-d="-1" aria-label="Précédent">${chevL}</button><b>${label}</b><button class="icon-btn" data-a="calNav" data-d="1" aria-label="Suivant">${chevR}</button></div>
    <button class="btn sm" data-a="calToday">Aujourd’hui</button></div>
    <div class="legend"><span><span class="chip st-done" style="--c:#9aa7b8;--ink:#10131a;display:inline-block">✔ Réalisée</span></span><span><span class="chip st-todo" style="--c:#9aa7b8;display:inline-block">À venir</span></span><span><span class="chip st-missed" style="--c:#9aa7b8;display:inline-block">✕ Non réalisée</span></span></div>`;
  let body = '';
  if (view === 'month') {
    const first = fmt(new Date(y, m, 1)), last = fmt(new Date(y, m + 1, 0));
    const from = startOfWeek(first), to = addDays(startOfWeek(last), 6);
    let cells = '';
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const list = idx.get(d) || [], out = d < first || d > last;
      cells += `<button class="mday ${out ? 'out' : ''} ${d === td ? 'today' : ''}" data-a="openDay" data-d="${d}" aria-label="${esc(longDate(d))}"><span class="n">${parse(d).getDate()}</span>${list.slice(0, 3).map(chipHtml).join('')}${list.length > 3 ? `<span class="more">+${list.length - 3}</span>` : ''}</button>`;
    }
    body = `<div class="mgrid">${DOW.map(n => `<div class="wd">${n}</div>`).join('')}${cells}</div>`;
  } else {
    body = '<div class="ygrid">' + MONTHS.map((mn, mi) => {
      const first = fmt(new Date(y, mi, 1)), last = new Date(y, mi + 1, 0).getDate(), off = dow(first);
      let cells = DOW.map(n => `<div class="ydn">${n[0]}</div>`).join('') + '<span class="yd blank"></span>'.repeat(off);
      for (let d = 1; d <= last; d++) {
        const ds = `${y}-${pad(mi + 1)}-${pad(d)}`, list = idx.get(ds) || [];
        cells += `<button class="yd ${list.length ? 'has' : ''} ${ds === td ? 'today' : ''}" data-a="openDay" data-d="${ds}" aria-label="${esc(longDate(ds))}">${list.length ? `<span class="segs">${list.map(s => `<i class="sg st-${status(s)}" style="--c:${act(s.actId).color}"></i>`).join('')}</span>` : ''}<b>${d}</b></button>`;
      }
      return `<div class="ymonth"><button data-a="openMonth" data-m="${mi}">${cap(mn)}</button><div class="ydays">${cells}</div></div>`;
    }).join('') + '</div>';
  }
  return pageHead('Calendrier', 'Toutes tes séances, jour par jour') + bar + body;
}
function dayModal(d) {
  return {
    build() {
      const list = byDate().get(d) || [];
      return `<div class="mh"><div><h2>${esc(cap(longDate(d)))}</h2><p>${list.length ? `${list.length} séance${list.length > 1 ? 's' : ''} prévue${list.length > 1 ? 's' : ''}` : 'Aucune séance prévue'}</p></div></div>
        <div class="scards" style="margin:0">${list.map(s => sessionCard(s, 'day')).join('')}</div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Fermer</button>${list.length ? `<button class="btn" data-a="gotoDay" data-d="${d}">Ouvrir dans « Activité du jour »</button>` : ''}<button class="btn pri" data-a="add" data-d="${d}">＋ Ajouter</button></div>`;
    }
  };
}
function addModal(d) {
  return {
    build() { return `<div class="mh"><h2>Ajouter une séance</h2></div>${planForm(d, true)}<div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button></div>`; },
    mount(sheet) { $$('.planform', sheet).forEach(updatePreview); }
  };
}

function pagePR() {
  const done = db.sessions.filter(s => s.done && s.result);
  const blocks = [];
  db.activities.filter(a => a.type === 'distance').forEach(a => {
    const mine = done.filter(s => s.actId === a.id);
    const timed = mine.filter(s => s.result.km && s.result.time);
    const cards = PR_DIST.map(T => {
      let best = null;
      timed.forEach(s => { const km = s.result.km; if (km >= T && km <= T * 1.1) { const t = s.result.time * T / km; if (!best || t < best.t) best = { t, s, km }; } });
      return best ? prCard(`${T} km`, (best.km === T ? '' : '≈ ') + fmtClock(best.t), `${fmtPace(T, best.t)} /km · ${shortDate(best.s.date)} ${parse(best.s.date).getFullYear()}${best.km === T ? '' : ` (sortie de ${nf(best.km)} km)`}`, `${a.id}|${T}`) : prCard(`${T} km`, '', '');
    });
    let dp = null;
    mine.forEach(s => { if (s.result.dplus > 0 && (!dp || s.result.dplus > dp.result.dplus)) dp = s; });
    cards.push(dp ? prCard('D+ max sur une séance', `${nf(dp.result.dplus)} m`, `${nf(dp.result.km || 0)} km · ${shortDate(dp.date)} ${parse(dp.date).getFullYear()}`, `${a.id}|dp`) : prCard('D+ max sur une séance', '', ''));
    blocks.push(`<section class="card" style="--c:${a.color}"><h2 style="display:flex;align-items:center;gap:10px"><i class="dot"></i><button class="lnk" data-a="detail" data-k="act" data-v="${a.id}" style="font:inherit">${esc(a.name)}</button></h2><div class="prgrid">${cards.join('')}</div></section>`);
  });
  // Meilleure charge par exercice (tous exercices confondus)
  const ex = new Map();
  done.filter(s => typeOf(s.actId) === 'perf').forEach(s => (s.result.exos || []).forEach(e => {
    if (!e.n || !(e.k > 0)) return;
    const key = e.n.trim().toLowerCase(), cur = ex.get(key);
    if (!cur || e.k > cur.e.k || (e.k === cur.e.k && (e.r || 0) > (cur.e.r || 0))) ex.set(key, { e, s, key });
  }));
  if (db.activities.some(a => a.type === 'perf')) {
    const rows = [...ex.values()].sort((a, b) => a.e.n.localeCompare(b.e.n, 'fr'));
    blocks.push(`<section class="card"><h2>Meilleure charge par exercice</h2>${rows.length ? rows.map(({ e, s, key }) => `<div class="prrow" style="--c:${act(s.actId).color}" role="button" tabindex="0" data-a="detail" data-k="exo" data-v="${esc(key)}"><b>${esc(e.n)}</b><strong>${nf(e.k)} kg</strong><span class="go">${IC.out}</span><small>${e.r != null ? (e.s ? `${e.s} × ${e.r} · ` : `${e.r} rép. · `) : ''}${shortDate(s.date)} ${parse(s.date).getFullYear()} · ${esc(act(s.actId).name)}</small></div>`).join('') : '<p class="mute">Aucune charge enregistrée pour le moment. Renseigne le nom et la charge d’un exercice en validant une séance « Perf / exos ».</p>'}</section>`);
  }
  const body = blocks.length ? `<div class="sect-gap">${blocks.join('')}<p class="hint">Touche une vignette pour voir toutes les séances liées. Un record de course vient d’une sortie dont la distance est comprise entre le palier et +10 % (ex. 10 à 11 km pour le 10 km) ; le temps est ramené au palier au prorata (≈).</p></div>`
    : `<div class="empty"><span>Crée une activité « Km / distance » ou « Perf / exos » et valide des séances pour voir tes records.</span><button class="btn pri" data-a="nav" data-p="plan">Aller à la planification</button></div>`;
  return pageHead('Records personnels', 'Tes meilleures performances à ce jour') + body;
}

let stravaPending = null;
function stravaModal() {
  return {
    build() {
      const p = stravaPending, have = new Set(db.sessions.map(s => s.strava).filter(Boolean));
      const fresh = p.runs.filter(r => !have.has(r.key));
      const dActs = db.activities.filter(a => a.type === 'distance');
      p.fresh = fresh;
      const opts = dActs.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('') + `<option value="__new" ${dActs.length ? '' : 'selected'}>＋ Créer « Course à pied »</option>`;
      return `<div class="mh"><h2>Import Strava</h2></div>
        <div class="stack"><p>${p.runs.length} course${p.runs.length > 1 ? 's' : ''} à pied trouvée${p.runs.length > 1 ? 's' : ''} sur ${p.total} activité${p.total > 1 ? 's' : ''} du fichier. <b>${fresh.length}</b> nouvelle${fresh.length > 1 ? 's' : ''}${p.runs.length - fresh.length ? `, ${p.runs.length - fresh.length} déjà importée${p.runs.length - fresh.length > 1 ? 's' : ''} (ignorée${p.runs.length - fresh.length > 1 ? 's' : ''})` : ''}.</p>
        ${fresh.length ? `<label class="f"><span>Ajouter ces sorties à l’activité</span><select name="target">${opts}</select></label>
        <p class="hint">Chaque sortie devient une séance déjà validée avec ses km, son temps et son dénivelé (+/− si présents dans le fichier).</p>` : ''}
        <p class="err"></p></div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button>${fresh.length ? '<button class="btn pri" data-a="stravaGo">Importer</button>' : ''}</div>`;
    }
  };
}

// =====================================================================
// Réglages / sauvegarde
// =====================================================================
function settingsModal() {
  return {
    build() {
      const n = db.sessions.length;
      return `<div class="mh"><h2>Données et réglages</h2></div>
        <div class="stack">
          <p class="mute">Tes données sont enregistrées sur cet appareil (${n} séance${n > 1 ? 's' : ''}, ${db.activities.length} activité${db.activities.length > 1 ? 's' : ''}). Pour les transférer entre ton PC et ton téléphone, exporte un fichier de sauvegarde puis importe-le sur l’autre appareil.</p>
          <div class="btns"><button class="btn" data-a="export">Exporter la sauvegarde</button><label class="btn" style="cursor:pointer">Importer une sauvegarde<input type="file" accept=".json,application/json" data-c="import" class="sr"></label></div>
          <div class="fld"><span class="lbl">Strava</span><label class="btn" style="cursor:pointer;justify-self:start">Importer mes courses (activities.csv)<input type="file" accept=".csv,text/csv" data-c="stravaFile" class="sr"></label>
            <p class="hint">Sur strava.com : Paramètres › Mon compte › « Télécharger ou supprimer votre compte » › demander l’archive. Décompresse le .zip reçu et choisis le fichier <b>activities.csv</b>. Seules les courses à pied sont importées ; un second import ne crée pas de doublons.</p></div>
          ${deferredInstall ? '<button class="btn pri" data-a="install">Installer l’application</button>' : '<p class="mute" style="font-size:13px">Pour installer l’application : sur Android, menu ⋮ de Chrome puis « Installer l’application » ; sur Windows, icône d’installation dans la barre d’adresse d’Edge ou de Chrome.</p>'}
          <button class="btn ghost danger" data-a="wipe" style="justify-self:start">Effacer toutes les données</button>
        </div><div class="mfoot"><button class="btn" data-a="close">Fermer</button></div>`;
    }
  };
}

const A = {
  nav: t => { ui.page = t.dataset.p; window.scrollTo(0, 0); render(); },
  close: () => closeModal(1),
  modalOk: () => { const m = modals[modals.length - 1]; if (m && m.onOk) m.onOk(); },
  settings: () => openModal(settingsModal()),
  detail: t => openModal(detailModal(t.dataset.k, t.dataset.v)),
  go: t => {
    const d = t.dataset, n = modals.length;
    if (d.p === 'curves') { ui.focus = d.f || ''; if (d.ex) ui.ex.key = d.ex; }
    if (d.p === 'today' && d.d) ui.day = d.d;
    if (d.p === 'calendar') { const x = parse(d.d || today()); ui.cal.view = 'month'; ui.cal.y = x.getFullYear(); ui.cal.m = x.getMonth(); }
    ui.page = d.p;
    if (n) closeModal(n);
    window.scrollTo(0, 0); render();
  },

  // courbes : exercice et métrique
  exSel: t => { ui.ex.key = t.dataset.k; render(); },
  exMet: t => { ui.ex.met = t.dataset.k; render(); },

  // période (stats et courbes)
  per: t => { ui.per = { unit: t.dataset.u, anchor: today() }; render(); },
  perNav: t => { ui.per.anchor = shiftAnchor(ui.per.unit, ui.per.anchor, +t.dataset.d); render(); },
  perToday: () => { ui.per.anchor = today(); render(); },
  chartOpt: t => { ui.chart[t.dataset.k] = !ui.chart[t.dataset.k]; render(); },

  // jour
  dayNav: t => { ui.day = addDays(ui.day, +t.dataset.d); render(); },
  dayToday: () => { ui.day = today(); render(); },
  showPicker: () => { const i = $('#dp'); if (!i) return; try { i.showPicker(); } catch (e) { i.focus(); i.click(); } },
  gotoDay: t => { const n = modals.length; ui.day = t.dataset.d; ui.page = 'today'; closeModal(n); window.scrollTo(0, 0); render(); },

  // validation
  validate: t => openModal(validateModal(t.dataset.id)),
  addExo: t => { const c = $('#exos', sheetOf(t)); c.insertAdjacentHTML('beforeend', exoRow({ n: '' })); c.lastElementChild.querySelector('input').focus(); },
  rmExo: t => { const c = t.closest('#exos'); if (c.children.length > 1) t.closest('.exo').remove(); else $$('input', t.closest('.exo')).forEach(i => i.value = ''); },
  feel: t => { const on = t.getAttribute('aria-pressed') === 'true'; $$('.feel button', t.parentElement).forEach(b => b.setAttribute('aria-pressed', 'false')); if (!on) t.setAttribute('aria-pressed', 'true'); },
  confirmValidate: t => {
    const s = getS(t.dataset.id), root = sheetOf(t); if (!s) return;
    const type = typeOf(s.actId), res = {};
    if (type === 'distance') {
      const time = parseDur(val(root, 'time'));
      if (Number.isNaN(time)) return showErr(root, 'Temps invalide : utilise h:mm:ss ou mm:ss (ex. 52:30).');
      const bad = ['km', 'dplus', 'dminus'].find(n => val(root, n).trim() && parseNum(val(root, n)) == null);
      if (bad) return showErr(root, 'Les km et dénivelés doivent être des nombres positifs.');
      res.km = parseNum(val(root, 'km')); res.time = time; res.dplus = parseNum(val(root, 'dplus')); res.dminus = parseNum(val(root, 'dminus'));
    }
    if (type === 'qty') {
      const q = parseInt0(val(root, 'qty'));
      if (val(root, 'qty').trim() && q == null) return showErr(root, 'La quantité doit être un entier positif.');
      res.qty = q;
    }
    if (type === 'perf') {
      const rows = $$('.exo', root);
      for (const r of rows) for (const n of ['es', 'er']) if (val(r, n).trim() && parseInt0(val(r, n)) == null) return showErr(root, 'Séries et répétitions doivent être des entiers positifs.');
      if (rows.some(r => val(r, 'ek').trim() && parseNum(val(r, 'ek')) == null)) return showErr(root, 'La charge doit être un nombre positif (kg).');
      res.exos = rows.map(r => ({ n: val(r, 'en').trim(), s: parseInt0(val(r, 'es')), r: parseInt0(val(r, 'er')), k: parseNum(val(r, 'ek')), p: val(r, 'ep').trim() })).filter(e => e.n || e.r != null || e.k != null || e.s != null || e.p);
    }
    const f = $('.feel [aria-pressed="true"]', root); res.feeling = f ? +f.dataset.v : null;
    res.note = val(root, 'note').trim();
    const wasDone = s.done;
    s.done = true; s.doneAt = Date.now(); s.result = res;
    save(); closeModal(1); render(); toast(wasDone ? 'Données enregistrées' : 'Séance validée ✔');
  },
  unvalidate: t => { const s = getS(t.dataset.id); if (!s) return; s.done = false; save(); render(); toast('Validation annulée'); },

  // ajout / planification
  add: t => openModal(addModal(t.dataset.d)),
  planMode: t => { const r = t.closest('.planform'); r.dataset.mode = t.dataset.v; ui.pd.mode = t.dataset.v; $$('[data-a="planMode"]', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); updatePreview(r); },
  planEnd: t => { const r = t.closest('.planform'); r.dataset.end = t.dataset.v; ui.pd.endType = t.dataset.v; $$('[data-a="planEnd"]', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); updatePreview(r); },
  planDay: t => { t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); updatePreview(t.closest('.planform')); },
  addSessions: t => {
    const r = t.closest('.planform'), actId = val(r, 'act');
    if (!actId) return showErr(r, 'Choisis une activité.');
    const type = typeOf(actId), km = type === 'distance' ? parseNum(val(r, 'km')) : null, info = val(r, 'info').trim();
    let dates;
    if (r.dataset.mode === 'single') { const d = val(r, 'date'); if (!d) return showErr(r, 'Choisis une date.'); dates = [d]; }
    else {
      if (!$$('.dbtn[aria-pressed="true"]', r).length) return showErr(r, 'Choisis au moins un jour de la semaine.');
      if (!val(r, 'start')) return showErr(r, 'Choisis une date de début.');
      dates = recDates(r);
      if (!dates.length) return showErr(r, 'Aucune date ne correspond à ces réglages. Vérifie la fin de la série.');
    }
    let seriesId = null;
    if (dates.length > 1 || r.dataset.mode === 'rec') {
      seriesId = uid();
      db.series.push({ id: seriesId, days: $$('.dbtn[aria-pressed="true"]', r).map(b => +b.dataset.i) });
    }
    dates.forEach(d => db.sessions.push({ id: uid(), date: d, actId, info, km, seriesId, done: false, result: null }));
    ui.pd.actId = actId; ui.pd.days = $$('.dbtn[aria-pressed="true"]', r).map(b => +b.dataset.i); ui.pd.weeks = parseInt(val(r, 'weeks'), 10) || 8;
    save();
    if (t.closest('.sheet')) closeModal(1);
    render(); toast(`${dates.length} séance${dates.length > 1 ? 's' : ''} ajoutée${dates.length > 1 ? 's' : ''}`);
  },

  // activités
  newAct: () => openModal(actModal(null)),
  editAct: t => openModal(actModal(t.dataset.id)),
  pickColor: t => { const r = sheetOf(t); $$('.sw', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); r.querySelector('[name=color]').value = t.dataset.col; r.querySelector('[name=pick]').value = t.dataset.col; },
  saveAct: t => {
    const r = sheetOf(t), id = t.dataset.id, name = val(r, 'name').trim(), color = val(r, 'color');
    const type = (r.querySelector('[name=type]:checked') || {}).value || 'other';
    if (!name) return showErr(r, 'Donne un titre à l’activité.');
    if (db.activities.some(a => a.id !== id && a.name.toLowerCase() === name.toLowerCase())) return showErr(r, 'Une activité porte déjà ce titre.');
    if (id) { const a = getA(id); a.name = name; a.color = color; a.type = type; }
    else { const a = { id: uid(), name, color, type }; db.activities.push(a); ui.pd.actId = a.id; }
    save(); closeModal(1); render(); toast(id ? 'Activité modifiée' : 'Activité créée');
  },
  delAct: t => {
    const id = t.dataset.id, a = getA(id), n = db.sessions.filter(s => s.actId === id).length;
    confirmModal({
      title: 'Supprimer cette activité ?', danger: true, ok: 'Supprimer',
      text: n ? `« ${esc(a.name)} » et ses <b>${n} séance${n > 1 ? 's' : ''}</b> (planifiées ou validées) seront supprimées définitivement.` : `« ${esc(a.name)} » sera supprimée.`,
      onOk: () => { db.sessions = db.sessions.filter(s => s.actId !== id); db.activities = db.activities.filter(x => x.id !== id); if (ui.pd.actId === id) ui.pd.actId = ''; cleanSeries(); save(); closeModal(2); render(); toast('Activité supprimée'); }
    });
  },

  // modification / suppression de séances
  editS: t => openModal(editModal(t.dataset.id, false)),
  editSeries: t => {
    const ss = db.sessions.filter(s => s.seriesId === t.dataset.id).sort((a, b) => a.date < b.date ? -1 : 1);
    const first = ss.find(s => !s.done) || ss[0]; if (first) openModal(editModal(first.id, true));
  },
  saveEdit: t => {
    const r = sheetOf(t), s = getS(t.dataset.id), fixed = t.dataset.fixed === '1'; if (!s) return;
    const actId = val(r, 'act'), type = typeOf(actId);
    const scope = fixed ? 'all' : ((r.querySelector('[name=scope]:checked') || {}).value || 'one');
    const km = type === 'distance' ? parseNum(val(r, 'km')) : null, info = val(r, 'info').trim();
    if (scope === 'one') { const d = val(r, 'date') || s.date; Object.assign(s, { actId, info, km, date: d }); }
    else {
      const list = targets(s, scope);
      if (!list.length) return showErr(r, 'Aucune séance non validée à modifier.');
      list.forEach(x => Object.assign(x, { actId, info, km }));
    }
    save(); closeModal(1); render(); toast('Modifications enregistrées');
  },
  delS: t => openModal(delModal(t.dataset.id, t.dataset.fixed === '1')),
  confirmDel: t => {
    const r = sheetOf(t), s = getS(t.dataset.id), fixed = t.dataset.fixed === '1'; if (!s) return;
    const scope = fixed ? 'all' : ((r.querySelector('[name=scope]:checked') || {}).value || 'one');
    if (scope === 'one') db.sessions = db.sessions.filter(x => x.id !== s.id);
    else {
      const gone = new Set(targets(s, scope).map(x => x.id));
      db.sessions = db.sessions.filter(x => !gone.has(x.id));
      if (scope === 'all') db.sessions.forEach(x => { if (x.seriesId === s.seriesId) x.seriesId = null; });
    }
    cleanSeries(); save(); closeModal(2); render(); toast('Supprimé');
  },
  delSeries: t => {
    const id = t.dataset.id, ss = db.sessions.filter(s => s.seriesId === id), todo = ss.filter(s => !s.done).length, kept = ss.length - todo;
    confirmModal({
      title: 'Supprimer cette série ?', danger: true, ok: 'Supprimer',
      text: `${todo} séance${todo > 1 ? 's' : ''} non validée${todo > 1 ? 's' : ''} ${todo > 1 ? 'seront supprimées' : 'sera supprimée'}.${kept ? ` Les ${kept} séance${kept > 1 ? 's' : ''} déjà validée${kept > 1 ? 's' : ''} ${kept > 1 ? 'sont conservées' : 'est conservée'}.` : ''}`,
      onOk: () => { db.sessions = db.sessions.filter(s => !(s.seriesId === id && !s.done)); db.sessions.forEach(s => { if (s.seriesId === id) s.seriesId = null; }); cleanSeries(); save(); closeModal(1); render(); toast('Série supprimée'); }
    });
  },

  // import Strava
  stravaGo: t => {
    const root = sheetOf(t), p = stravaPending; if (!p) return;
    let actId = val(root, 'target');
    if (actId === '__new') {
      let name = 'Course à pied', i = 2;
      while (db.activities.some(a => a.name.toLowerCase() === name.toLowerCase())) name = `Course à pied ${i++}`;
      const a = { id: uid(), name, color: freeColor(), type: 'distance' }; db.activities.push(a); actId = a.id;
    }
    if (!actId) return showErr(root, 'Choisis une activité.');
    p.fresh.forEach(r => db.sessions.push({ id: uid(), date: r.date, actId, info: r.name ? `Strava : ${r.name}` : 'Importé de Strava', km: null, seriesId: null, done: true, doneAt: Date.now(), strava: r.key,
      result: { km: r.km, time: r.time, dplus: r.dplus, dminus: r.dminus, feeling: null, note: '' } }));
    const n = p.fresh.length; stravaPending = null;
    save(); closeModal(2); render(); toast(`${n} course${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}`);
  },

  // calendrier
  calView: t => { ui.cal.view = t.dataset.v; render(); },
  calNav: t => {
    const d = +t.dataset.d;
    if (ui.cal.view === 'year') ui.cal.y += d;
    else { const n = new Date(ui.cal.y, ui.cal.m + d, 1); ui.cal.y = n.getFullYear(); ui.cal.m = n.getMonth(); }
    render();
  },
  calToday: () => { const n = new Date(); ui.cal.y = n.getFullYear(); ui.cal.m = n.getMonth(); render(); },
  openMonth: t => { ui.cal.view = 'month'; ui.cal.m = +t.dataset.m; render(); },
  openDay: t => openModal(dayModal(t.dataset.d)),

  // données
  export: () => {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cadence-sauvegarde-${today()}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Sauvegarde exportée');
  },
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeModal(1); },
  wipe: () => confirmModal({
    title: 'Effacer toutes les données ?', danger: true, ok: 'Tout effacer',
    text: 'Toutes les activités et toutes les séances seront supprimées de cet appareil. Pense à exporter une sauvegarde avant.',
    onOk: () => { setDb({ v: 1, activities: [], sessions: [], series: [] }); save(); closeModal(2); render(); toast('Données effacées'); }
  })
};
// Changements de champs
const C = {
  dayPick: t => { if (t.value) { ui.day = t.value; render(); } },
  planAct: t => {
    const r = t.closest('.planform');
    if (t.value === '__new') { t.value = ui.pd.actId || ''; openModal(actModal(null)); return; }
    ui.pd.actId = t.value; r.dataset.km = typeOf(t.value) === 'distance' ? 1 : 0;
  },
  editAct: t => { t.closest('.planform').dataset.km = typeOf(t.value) === 'distance' ? 1 : 0; },
  planPrev: t => updatePreview(t.closest('.planform')),
  customColor: t => { const r = sheetOf(t); r.querySelector('[name=color]').value = t.value; $$('.sw', r).forEach(b => b.setAttribute('aria-pressed', 'false')); },
  stravaFile: t => {
    const f = t.files && t.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { stravaPending = parseStrava(String(rd.result)); openModal(stravaModal()); }
      catch (e) { toast('Fichier non reconnu : choisis le fichier activities.csv de l’export Strava.'); }
    };
    rd.readAsText(f); t.value = '';
  },
  import: t => {
    const f = t.files && t.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const o = JSON.parse(rd.result);
        if (!o || !Array.isArray(o.activities) || !Array.isArray(o.sessions)) throw 0;
        o.series = Array.isArray(o.series) ? o.series : [];
        confirmModal({
          title: 'Importer cette sauvegarde ?', danger: true, ok: 'Remplacer mes données',
          text: `Le fichier contient ${o.activities.length} activité${o.activities.length > 1 ? 's' : ''} et ${o.sessions.length} séance${o.sessions.length > 1 ? 's' : ''}. Elles <b>remplaceront</b> les données actuelles de cet appareil.`,
          onOk: () => { setDb(o); save(); closeModal(2); render(); toast('Sauvegarde importée'); }
        });
      } catch (e) { toast('Fichier invalide : ce n’est pas une sauvegarde Cadence.'); }
    };
    rd.readAsText(f); t.value = '';
  }
};
document.addEventListener('click', e => {
  const o = e.target.closest('.overlay');
  if (o && e.target === o) { closeModal(1); return; }
  const t = e.target.closest('[data-a]');
  if (t && A[t.dataset.a]) { e.preventDefault(); A[t.dataset.a](t, e); }
});
['change', 'input'].forEach(ev => document.addEventListener(ev, e => {
  const t = e.target.closest('[data-c]'); if (!t || !C[t.dataset.c]) return;
  const k = t.dataset.c;
  if (ev === 'input' && !['planPrev', 'customColor'].includes(k)) return;
  if (ev === 'change' && k === 'planPrev') { C[k](t); return; }
  C[k](t);
}));
// Note sur la portée des modifications
document.addEventListener('change', e => {
  if (e.target.name !== 'scope') return;
  const r = e.target.closest('.planform');
  if (r && r.classList.contains('ef')) { r.dataset.scope = e.target.value; const n = $('#scopeNote', r); if (n) n.hidden = e.target.value === 'one'; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modals.length) { closeModal(1); return; }
  if ((e.key === 'Enter' || e.key === ' ') && !/^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(e.target.tagName)) {
    const t = e.target.closest && e.target.closest('[role="button"][data-a]');
    if (t && A[t.dataset.a]) { e.preventDefault(); A[t.dataset.a](t, e); }
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.lastToday !== today()) render(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

// ---------- Démarrage ----------
(function init() {
  const h = location.hash.replace('#', '');
  if (h === 'global') ui.page = 'stats';
  else if (PAGES[h]) ui.page = h;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
