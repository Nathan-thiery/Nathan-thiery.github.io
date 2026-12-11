// ui/stats.js — Page Stats (tableau de bord de la période).
import { act, db, ui } from '../state.js';
import { periodRange, prevRange } from '../domain/period.js';
import { pstats, rateOf, sessSummary, streak } from '../domain/stats.js';
import { delta } from './cards.js';
import { IC } from './icons.js';
import { pageHead, periodBar } from './layout.js';
import { heatSvg, radarSvg, ringSvg, sparkBars } from './svg.js';
import { makeBuckets, shortDate } from '../utils/date.js';
import { esc, fmtDur, fmtPace, nf } from '../utils/format.js';
import { norm } from '../utils/strava.js';

/**
 * Page Stats : tableau de bord de la période.
 *
 * @returns {string} HTML de la page.
 */
export function pageStats() {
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
