// ui/cards.js — Cartes et lignes HTML : séance, résultat, activité, record, variation.
import { FEEL, ST, TYPES } from '../config.js';
import { act, status } from '../state.js';
import { IC } from './icons.js';
import { dn, today } from '../utils/date.js';
import { esc, fmtClock, fmtPace, ink, nf } from '../utils/format.js';

function resultHtml(s) {
  const r = s.result; if (!r) return '';
  const a = act(s.actId), parts = [];
  if (a.type === 'distance') {
    if (r.km != null) parts.push(`<div class="rk"><b>${nf(r.km)}</b> km${r.time ? ` · <b style="font-size:20px">${fmtClock(r.time)}</b>${r.km ? ` · ${fmtPace(r.km, r.time)} /km` : ''}` : ''}</div>`);
    else if (r.time) parts.push(`<div class="rk"><b>${fmtClock(r.time)}</b></div>`);
    if (r.dplus != null || r.dminus != null) parts.push(`<div class="rk">${r.dplus != null ? `D+ <b style="font-size:18px">${nf(r.dplus)}</b> m` : ''}${r.dplus != null && r.dminus != null ? ' · ' : ''}${r.dminus != null ? `D− <b style="font-size:18px">${nf(r.dminus)}</b> m` : ''}</div>`);
  }
  if (a.type === 'qty' && r.qty != null) parts.push(`<div class="rk"><b>${nf(r.qty)}</b></div>`);
  if (a.type === 'perf' && r.exos && r.exos.length) parts.push(`<ul class="rx">${r.exos.map(e => `<li><span>${esc(e.n)}</span><em>${esc(exoText(e))}</em></li>`).join('')}</ul>`);
  if (r.feeling) parts.push(`<div>${FEEL[r.feeling - 1][0]} ${FEEL[r.feeling - 1][1]}</div>`);
  if (r.note) parts.push(`<p class="rn">${esc(r.note)}</p>`);
  return parts.length ? `<div class="res">${parts.join('')}</div>` : '';
}

function exoText(e) {
  const bits = [];
  if (e.r != null) bits.push(e.s ? `${e.s} × ${e.r}` : `${e.r} rép.`);
  else if (e.s) bits.push(`${e.s} séries`);
  if (e.k != null) bits.push(`${nf(e.k)} kg`);
  if (e.p) bits.push(e.p);
  return bits.join(' · ');
}

export function sessionCard(s, ctx) {
  const a = act(s.actId), st = status(s);
  const meta = [TYPES[a.type]];
  if (a.type === 'distance' && s.km != null) meta.push(`${nf(s.km)} km prévus`);
  if (s.seriesId) meta.push('Récurrente');
  let actions = '';
  if (ctx === 'today') {
    actions = s.done
      ? `<button class="btn sm" data-a="validate" data-id="${s.id}">Modifier les données</button><button class="btn sm ghost" data-a="unvalidate" data-id="${s.id}">Annuler la validation</button><button class="btn sm ghost" data-a="editS" data-id="${s.id}">Modifier la séance</button>`
      : `<button class="btn pri" data-a="validate" data-id="${s.id}">Valider la séance</button><button class="btn ghost" data-a="editS" data-id="${s.id}">Modifier</button>`;
  } else {
    actions = `<button class="btn sm" data-a="editS" data-id="${s.id}">Modifier</button>`;
  }
  return `<article class="scard st-${st}" style="--c:${a.color}">
    <div class="scard-top"><h3>${a.id ? `<button class="lnk" data-a="detail" data-k="act" data-v="${a.id}">${esc(a.name)}</button>` : esc(a.name)}</h3><span class="tag ${st}">${s.done ? '✔ ' : ''}${ST[st]}</span></div>
    <div class="smeta">${meta.map(esc).join('<span>·</span>')}</div>
    ${s.info ? `<div class="sinfo">${esc(s.info)}</div>` : '<div class="mute">Pas de détail pour cette séance.</div>'}
    ${resultHtml(s)}
    <div class="btns">${actions}</div></article>`;
}

export function chipHtml(s) {
  const a = act(s.actId), st = status(s), mark = st === 'done' ? '✔ ' : st === 'missed' ? '✕ ' : '';
  return `<span class="chip st-${st}" style="--c:${a.color};--ink:${ink(a.color)}" title="${esc(a.name)} – ${ST[st]}">${mark}${esc(a.name)}</span>`;
}

export function prCard(label, main, sub, detail) {
  const click = main && detail ? `role="button" tabindex="0" data-a="detail" data-k="pr" data-v="${detail}"` : '';
  return `<div class="pr ${main ? '' : 'none'}" ${click}>${click ? `<span class="go">${IC.out}</span>` : ''}<span class="pl">${label}</span><strong>${main || '—'}</strong><small>${sub || 'Pas encore de record'}</small></div>`;
}

export const actRow = (id, n, tot, label) => { const a = act(id); return `<div class="arow" style="--c:${a.color}" role="button" tabindex="0" data-a="detail" data-k="act" data-v="${id}"><i class="dot"></i><b>${esc(a.name)}</b><span>${label}</span><div class="meter"><i style="width:${tot ? n / tot * 100 : 0}%"></i></div><span class="go">${IC.out}</span></div>`; };

export function delta(cur, prev) {
  if (prev == null || !(prev > 0)) return '';
  const p = Math.round((cur - prev) / prev * 100);
  if (p === 0) return '<em class="dl" title="Identique à la période précédente">= préc.</em>';
  return `<em class="dl ${p > 0 ? 'up' : 'dn'}" title="Par rapport à la période précédente">${p > 0 ? '↗ +' + p : '↘ −' + Math.abs(p)} %</em>`;
}
