// ui/svg.js — Petits dessins SVG : barres, courbes miniatures, anneau, radar, carte de chaleur, rose des jours.
import { DOW, DOWL } from '../config.js';
import { byDate, isRest, status } from '../state.js';
import { dayCond } from '../domain/conditions.js';
import { addDays, longDate, shortDate, startOfWeek, today } from '../utils/date.js';
import { esc } from '../utils/format.js';

/**
 * Petit histogramme.
 *
 * @param {number[]} vals - Valeurs.
 * @param {string} cls - Classe CSS.
 * @returns {string} HTML.
 */
export function sparkBars(vals, cls = 'spark') {
  const n = vals.length, mx = Math.max(0, ...vals);
  if (!n || !mx) return '';
  const w = 100, h = 40, gap = n > 20 ? 1 : 2, bw = (w - gap * (n - 1)) / n;
  return `<svg class="${cls}" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${vals.map((v, i) => { const hh = Math.max(1.5, v / mx * h); return `<rect x="${(i * (bw + gap)).toFixed(2)}" y="${(h - hh).toFixed(2)}" width="${bw.toFixed(2)}" height="${hh.toFixed(2)}" rx="${Math.min(2, bw / 2).toFixed(2)}" fill="${i === n - 1 ? '#F5B547' : 'rgba(240,84,30,.78)'}"/>`; }).join('')}</svg>`;
}

/**
 * Courbe miniature.
 *
 * @param {Array} pts - Points {d, v}.
 * @param {Function} fmtv - Formatage d'une valeur.
 * @returns {string} SVG.
 */
export function miniLine(pts, fmtv) {
  if (!pts.length) return '';
  const W = 320, H = 100, p = 12, vs = pts.map(q => q.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = (hi - lo) || 1;
  const X = i => pts.length === 1 ? W / 2 : p + (W - 2 * p) * i / (pts.length - 1), Y = v => H - p - (v - lo) / rg * (H - 2 * p - 10);
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(q.v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution"><defs><linearGradient id="mlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0541E" stop-opacity=".35"/><stop offset="1" stop-color="#F0541E" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${X(pts.length - 1).toFixed(1)} ${H} L${X(0).toFixed(1)} ${H} Z" fill="url(#mlg)"/><path d="${d}" fill="none" stroke="#F5B547" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${(pts.length <= 18 ? pts : []).map((q, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="3.5" fill="#1a110d" stroke="#F5B547" stroke-width="2"><title>${esc(shortDate(q.d))} : ${esc(fmtv(q.v))}</title></circle>`).join('')}</svg>`;
}

/**
 * Anneau de progression.
 *
 * @param {number} frac - Proportion entre 0 et 1.
 * @returns {string} SVG.
 */
export function ringSvg(frac) {
  const r = 15, C = 2 * Math.PI * r, f = frac == null ? 0 : Math.max(0, Math.min(1, frac));
  return `<svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/><circle cx="20" cy="20" r="${r}" fill="none" stroke="#F5B547" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/></svg>`;
}

/**
 * Radar à plusieurs axes.
 *
 * @param {Array} axes - Axes avec leur valeur (0 à 1) et leur libellé.
 * @returns {string} SVG.
 */
export function radarSvg(axes) {
  const W = 420, H = 330, cx = W / 2, cy = 166, R = 108, n = axes.length;
  const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n, P = (i, r) => [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))];
  const poly = (vals, rad = R) => vals.map((v, i) => P(i, rad * Math.max(.04, v)).map(q => q.toFixed(1)).join(',')).join(' ');
  let g = '<defs><radialGradient id="rg1"><stop offset="0" stop-color="#F5B547" stop-opacity=".15"/><stop offset="1" stop-color="#F5B547" stop-opacity=".5"/></radialGradient><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  for (let k = 1; k <= 4; k++) g += `<polygon points="${poly(axes.map(() => 1), R * k / 4)}" fill="${k === 4 ? 'rgba(255,255,255,.03)' : 'none'}" stroke="rgba(255,255,255,${k === 4 ? .2 : .09})"/>`;
  axes.forEach((a, i) => { const [x, y] = P(i, R); g += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,.1)"/>`; });
  if (axes.some(a => a.p != null)) g += `<polygon class="rpoly" points="${poly(axes.map(a => a.p || 0))}" fill="rgba(240,84,30,.2)" stroke="#F0541E" stroke-width="2" stroke-linejoin="round" filter="url(#glow)"/>`;
  g += `<polygon class="rpoly" points="${poly(axes.map(a => a.c))}" fill="url(#rg1)" stroke="#F5B547" stroke-width="2.4" stroke-linejoin="round" filter="url(#glow)"/>`;
  axes.forEach((a, i) => { const [x, y] = P(i, R * Math.max(.04, a.c)); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#1a110d" stroke="#F5B547" stroke-width="2"/>`; });
  axes.forEach((a, i) => {
    const [x, y] = P(i, R + 20), c = Math.cos(ang(i)), s = Math.sin(ang(i)), anc = c > .3 ? 'start' : c < -.3 ? 'end' : 'middle';
    const ty = s > .6 ? y + 8 : s < -.6 ? y - 14 : y - 4;
    g += `<g class="rl" role="button" tabindex="0" data-a="detail" data-k="${a.k}" aria-label="${esc(a.n)} : détails"><rect x="${(anc === 'start' ? x - 6 : anc === 'end' ? x - 84 : x - 45).toFixed(1)}" y="${(ty - 14).toFixed(1)}" width="90" height="40" fill="transparent"/><text x="${x.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anc}">${esc(a.n)}</text><text x="${x.toFixed(1)}" y="${(ty + 16).toFixed(1)}" text-anchor="${anc}" style="fill:#F1E9E4;font-size:16px">${esc(a.t)}</text></g>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Radar des indicateurs de la période">${g}</svg>`;
}

/**
 * Carte de chaleur des 20 dernières semaines.
 *
 * @returns {string} SVG.
 */
export function heatSvg() {
  const WK = 20, cell = 13, gap = 3, step = cell + gap, start = addDays(startOfWeek(today()), -7 * (WK - 1)), td = today();
  const idx = byDate(); let g = '';
  for (let w = 0; w < WK; w++) for (let d = 0; d < 7; d++) {
    const ds = addDays(start, w * 7 + d), list = idx.get(ds) || [], act_ = list.filter(s => !isRest(s)), dn_ = act_.filter(s => s.done).length, ms = act_.some(s => status(s) === 'missed');
    const rest = !dn_ && list.some(isRest), cn = dayCond(ds);
    const fill = rest ? '#7C8CF8' : dn_ >= 3 ? '#F5B547' : dn_ === 2 ? '#F0541E' : dn_ === 1 ? '#8c3416' : 'rgba(255,255,255,.07)';
    const st = !dn_ && ms ? ' stroke="#FF5A5F" stroke-opacity=".7"' : (ds === td ? ' stroke="#fff"' : '');
    g += `<rect x="${w * step}" y="${d * step}" width="${cell}" height="${cell}" rx="3.5" fill="${fill}"${st} data-a="openDay" data-d="${ds}" ${ds > td ? 'opacity=".45"' : ''}><title>${esc(longDate(ds))} : ${rest ? 'jour de repos' : `${dn_} séance${dn_ > 1 ? 's' : ''} réalisée${dn_ > 1 ? 's' : ''}`}${cn.set ? (cn.met ? ' · objectif sommeil et repas atteint' : ' · objectif sommeil et repas non atteint') : ''}</title></rect>`;
    if (cn.set) g += `<circle cx="${w * step + cell - 3.2}" cy="${d * step + 3.2}" r="1.9" fill="${cn.met ? '#3DDC97' : '#FFB020'}" stroke="#10131a" stroke-width=".6" pointer-events="none"/>`;
  }
  return `<svg viewBox="0 0 ${WK * step - gap} ${7 * step - gap}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Séances réalisées sur les ${WK} dernières semaines">${g}</svg>`;
}

/**
 * Rose des jours de la semaine.
 *
 * @param {number[]} cnt - Séances par jour (lundi en premier).
 * @returns {string} SVG.
 */
export function roseSvg(cnt) {
  const W = 340, H = 310, cx = 170, cy = 154, R = 112;
  const tot = cnt.map(a => a.reduce((t, x) => t + x.v, 0)), mx = Math.max(1, ...tot);
  const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  let g = '';
  for (let k = 1; k <= 3; k++) g += `<circle cx="${cx}" cy="${cy}" r="${R * k / 3}" fill="none" stroke="rgba(255,255,255,.09)"/>`;
  for (let d = 0; d < 7; d++) {
    const a0 = -Math.PI / 2 + d * 2 * Math.PI / 7 + .03, a1 = -Math.PI / 2 + (d + 1) * 2 * Math.PI / 7 - .03; let c = 0;
    cnt[d].forEach(it => {
      const r0 = R * Math.sqrt(c / mx), r1 = R * Math.sqrt((c + it.v) / mx); c += it.v;
      const p1 = pt(r1, a0), p2 = pt(r1, a1), p3 = pt(Math.max(r0, .01), a1), p4 = pt(Math.max(r0, .01), a0);
      g += `<path d="M${p1} A${r1} ${r1} 0 0 1 ${p2} L${p3} A${Math.max(r0, .01)} ${Math.max(r0, .01)} 0 0 0 ${p4} Z" fill="${it.color}" fill-opacity=".85" stroke="#140d0a" stroke-width="1.5"><title>${DOWL[d]} · ${esc(it.name)} : ${it.v}</title></path>`;
    });
    const [lx, ly] = pt(R + 18, (a0 + a1) / 2);
    g += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle">${DOW[d]}</text>`;
  }
  return `<svg class="rose" viewBox="0 0 ${W} ${H}" role="img" aria-label="Séances réalisées par jour de la semaine">${g}</svg>`;
}
