// ui/calendar.js — Page Calendrier (mois et année), fenêtres d’un jour et d’ajout.
import { DOW, MONTHS } from '../config.js';
import { act, byDate, isRest, status, ui } from '../state.js';
import { dayCond } from '../domain/conditions.js';
import { chipHtml, sessionCard } from './cards.js';
import { condCard } from './conditions.js';
import { $$ } from './dom.js';
import { chevL, chevR } from './icons.js';
import { pageHead, render } from './layout.js';
import { openModal } from './modal.js';
import { planForm, updatePreview } from './plan.js';
import { addDays, dow, fmt, longDate, parse, startOfWeek, today } from '../utils/date.js';
import { cap, esc, ink, pad } from '../utils/format.js';

/**
 * Page Calendrier (vue mois ou année).
 *
 * @returns {string} HTML de la page.
 */
export function pageCalendar() {
  const { view, y, m } = ui.cal, idx = byDate(), td = today();
  const label = view === 'month' ? `${cap(MONTHS[m])} ${y}` : String(y);
  const bar = `<div class="cbar"><div class="seg"><button data-a="calView" data-v="month" aria-pressed="${view === 'month'}">Mensuel</button><button data-a="calView" data-v="year" aria-pressed="${view === 'year'}">Annuel</button></div>
    <div class="pnav"><button class="icon-btn" data-a="calNav" data-d="-1" aria-label="Précédent">${chevL}</button><b>${label}</b><button class="icon-btn" data-a="calNav" data-d="1" aria-label="Suivant">${chevR}</button></div>
    <button class="btn sm" data-a="calToday">Aujourd’hui</button></div>
    <div class="legend"><span><span class="chip st-done" style="--c:#9aa7b8;--ink:#10131a;display:inline-block">✔ Réalisée</span></span><span><span class="chip st-todo" style="--c:#9aa7b8;display:inline-block">À venir</span></span><span><span class="chip st-rest" style="--c:#7C8CF8;--ink:#10131a;display:inline-block">Repos</span></span><span><span class="chip st-missed" style="--c:#9aa7b8;display:inline-block">✕ Non réalisée</span></span></div>`;
  let body = '';
  if (view === 'month') {
    const first = fmt(new Date(y, m, 1)), last = fmt(new Date(y, m + 1, 0));
    const from = startOfWeek(first), to = addDays(startOfWeek(last), 6);
    let cells = '';
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const list = idx.get(d) || [], out = d < first || d > last, cn = dayCond(d), rest = list.some(isRest);
      cells += `<button class="mday ${out ? 'out' : ''} ${d === td ? 'today' : ''} ${rest ? 'rest' : ''}" data-a="openDay" data-d="${d}" aria-label="${esc(longDate(d))}"><span class="n">${parse(d).getDate()}${cn.set ? `<i class="cm ${cn.met ? 'ok' : 'ko'}" title="${esc(cn.met ? 'Objectif sommeil et repas atteint' : 'Objectif sommeil et repas non atteint')}"></i>` : ''}</span>${list.slice(0, 3).map(chipHtml).join('')}${list.length > 3 ? `<span class="more">+${list.length - 3}</span>` : ''}</button>`;
    }
    body = `<div class="mgrid">${DOW.map(n => `<div class="wd">${n}</div>`).join('')}${cells}</div>`;
  } else {
    body = '<div class="ygrid">' + MONTHS.map((mn, mi) => {
      const first = fmt(new Date(y, mi, 1)), last = new Date(y, mi + 1, 0).getDate(), off = dow(first);
      let cells = DOW.map(n => `<div class="ydn">${n[0]}</div>`).join('') + '<span class="yd blank"></span>'.repeat(off);
      for (let d = 1; d <= last; d++) {
        const ds = `${y}-${pad(mi + 1)}-${pad(d)}`, list = idx.get(ds) || [];
        cells += `<button class="yd ${list.length ? 'has' : ''} ${ds === td ? 'today' : ''} ${list.some(isRest) ? 'rest' : ''}" data-a="openDay" data-d="${ds}" aria-label="${esc(longDate(ds))}">${list.length ? `<span class="segs">${list.map(s => `<i class="sg st-${status(s)}" style="--c:${act(s.actId).color}"></i>`).join('')}</span>` : ''}<b>${d}</b></button>`;
      }
      return `<div class="ymonth"><button data-a="openMonth" data-m="${mi}">${cap(mn)}</button><div class="ydays">${cells}</div></div>`;
    }).join('') + '</div>';
  }
  return pageHead('Calendrier', 'Toutes tes séances, jour par jour') + bar + body;
}

export function dayModal(d) {
  return {
    build() {
      const list = byDate().get(d) || [];
      return `<div class="mh"><div><h2>${esc(cap(longDate(d)))}</h2><p>${list.length ? `${list.length} séance${list.length > 1 ? 's' : ''} prévue${list.length > 1 ? 's' : ''}` : 'Aucune séance prévue'}</p></div></div>
        ${condCard(d)}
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

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  add: t => openModal(addModal(t.dataset.d)),
  calView: t => { ui.cal.view = t.dataset.v; render(); },
  calNav: t => {
    const d = +t.dataset.d;
    if (ui.cal.view === 'year') ui.cal.y += d;
    else { const n = new Date(ui.cal.y, ui.cal.m + d, 1); ui.cal.y = n.getFullYear(); ui.cal.m = n.getMonth(); }
    render();
  },
  calToday: () => { const n = new Date(); ui.cal.y = n.getFullYear(); ui.cal.m = n.getMonth(); render(); },
  openMonth: t => { ui.cal.view = 'month'; ui.cal.m = +t.dataset.m; render(); },
  openDay: t => openModal(dayModal(t.dataset.d))
};
