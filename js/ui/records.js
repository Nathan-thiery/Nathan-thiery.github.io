// ui/records.js — Page PR (records et meilleures performances).
import { PR_DIST } from '../config.js';
import { act, db, sportOf, typeOf } from '../state.js';
import { prCard } from './cards.js';
import { IC } from './icons.js';
import { pageHead } from './layout.js';
import { parse, shortDate } from '../utils/date.js';
import { esc, fmtClock, fmtPace, nf } from '../utils/format.js';

/**
 * Page PR : records personnels.
 *
 * @returns {string} HTML de la page.
 */
export function pagePR() {
  const done = db.sessions.filter(s => s.done && s.result);
  const blocks = [];
  db.activities.filter(a => a.type === 'distance').forEach(a => {
    const mine = done.filter(s => s.actId === a.id);
    const timed = mine.filter(s => s.result.km && s.result.time);
    const cards = (sportOf(a.id) === 'run' ? PR_DIST : []).map(T => {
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
