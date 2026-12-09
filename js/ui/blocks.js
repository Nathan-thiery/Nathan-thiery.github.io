// ui/blocks.js — Gabarits HTML réutilisables (grille de chiffres, tableaux, sections, boutons).
import { parse, shortDate } from '../utils/date.js';
import { nf } from '../utils/format.js';

export const nodata = msg => `<p class="mute">${msg}</p>`;

export const fm = v => nf(Math.round(v * 10) / 10);

export const KP = rows => `<div class="kps">${rows.map(([l, v, s]) => `<div class="kp"><span>${l}</span><strong>${v}</strong>${s ? `<em>${s}</em>` : ''}</div>`).join('')}</div>`;

const lk = d => `role="button" tabindex="0" data-a="openDay" data-d="${d}"`;

export const TBL = (cols, head, rows) => `<div class="tbl" style="--cols:${cols}"><div class="tr th">${head.map(h => `<span>${h}</span>`).join('')}</div>${rows.join('')}</div>`;

export const TR = (cells, d) => `<div class="tr ${d ? 'lnkrow' : ''}" ${d ? lk(d) : ''}>${cells.map(c => `<span>${c}</span>`).join('')}</div>`;

export const SEC = (t, b) => `<div class="sec"><h3>${t}</h3>${b}</div>`;

export const goBtn = (label, attrs, cls = '') => `<button class="btn ${cls}" data-a="go" ${attrs}>${label}</button>`;

export const shortY = d => `${shortDate(d)} ${parse(d).getFullYear()}`;

export const gapTxt = g => g == null ? '–' : `${Math.max(1, Math.round(g))} j`;
