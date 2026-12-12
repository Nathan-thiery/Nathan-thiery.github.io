// ui/layout.js — Structure de la page : navigation, en-tête, barre de période, rendu général et démarrage.
import { PAGES } from '../config.js';
import { ui } from '../state.js';
import { periodLabel, periodRange } from '../domain/period.js';
import { pageCalendar } from './calendar.js';
import { bindBars, bindCharts, bindDist } from './charts.js';
import { pageCurves } from './curves.js';
import { $, $$ } from './dom.js';
import { chevL, chevR, IC } from './icons.js';
import { closeModal, modals, renderModals } from './modal.js';
import { pagePlan, updatePreview } from './plan.js';
import { pagePR } from './records.js';
import { pageStats } from './stats.js';
import { pageToday } from './today.js';
import { parse, shiftAnchor, today } from '../utils/date.js';
import { esc } from '../utils/format.js';

function renderNav() {
  $('#nav').innerHTML = `<span class="mark" aria-hidden="true">${IC.mark}</span>` +
    Object.entries(PAGES).map(([k, n]) => `<button class="navb" data-a="nav" data-p="${k}" ${ui.page === k ? 'aria-current="page"' : ''}>${IC[k]}<span>${n}</span></button>`).join('');
}

/**
 * En-tête d'une page.
 *
 * @param {string} title - Titre (HTML de confiance).
 * @param {string} sub - Sous-titre.
 * @param {string} right - HTML placé à droite.
 * @returns {string} HTML de l'en-tête.
 */
export function pageHead(title, sub = '', right = '') {
  return `<header class="head"><div><div class="crumb">Cadence<i>›</i>${esc(PAGES[ui.page])}</div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="head-r">${right}<button class="icon-btn" data-a="settings" aria-label="Données et réglages">${IC.gear}</button></div></header>`;
}

/**
 * Redessine la page courante et les modales ouvertes.
 */
export function render() {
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
  bindBars($('#view'));
  if (ui.focus) { const el = $(`[data-card="${ui.focus}"]`); ui.focus = ''; if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}

/**
 * Barre de choix de période (semaine… tout) et de navigation.
 *
 * @returns {string} HTML.
 */
export function periodBar() {
  const { unit, anchor } = ui.per;
  const units = [['week', 'Semaine'], ['month', 'Mois'], ['quarter', 'Trimestre'], ['year', 'Année'], ['all', 'Tout']];
  const isCur = unit === 'all' || periodRange(unit, anchor)[0] === periodRange(unit, today())[0];
  return `<div class="pbar"><div class="seg" role="group" aria-label="Période">${units.map(([k, n]) => `<button data-a="per" data-u="${k}" aria-pressed="${unit === k}">${n}</button>`).join('')}</div>
    ${unit !== 'all' ? `<div class="pnav"><button class="icon-btn" data-a="perNav" data-d="-1" aria-label="Période précédente">${chevL}</button><b>${esc(periodLabel(unit, anchor))}</b><button class="icon-btn" data-a="perNav" data-d="1" aria-label="Période suivante">${chevR}</button></div>${isCur ? '' : '<button class="btn sm" data-a="perToday">Aujourd’hui</button>'}` : ''}</div>`;
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  nav: t => { ui.page = t.dataset.p; window.scrollTo(0, 0); render(); },
  per: t => { ui.per = { unit: t.dataset.u, anchor: today() }; render(); },
  perNav: t => { ui.per.anchor = shiftAnchor(ui.per.unit, ui.per.anchor, +t.dataset.d); render(); },
  perToday: () => { ui.per.anchor = today(); render(); },
  chartOpt: t => { ui.chart[t.dataset.k] = !ui.chart[t.dataset.k]; render(); },
  go: t => {
    const d = t.dataset, n = modals.length;
    if (d.p === 'curves') { ui.focus = d.f || ''; if (d.ex) ui.ex.key = d.ex; }
    if (d.p === 'today' && d.d) ui.day = d.d;
    if (d.p === 'calendar') { const x = parse(d.d || today()); ui.cal.view = 'month'; ui.cal.y = x.getFullYear(); ui.cal.m = x.getMonth(); }
    ui.page = d.p;
    if (n) closeModal(n);
    window.scrollTo(0, 0); render();
  }
};

/** Choisit la page de départ (selon l'adresse), demande le stockage durable, affiche l'écran et enregistre le service worker. */
export function startApp() {
  const h = location.hash.replace('#', '');
  if (h === 'global') ui.page = 'stats';
  else if (PAGES[h]) ui.page = h;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
