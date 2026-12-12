// ui/events.js — Écouteurs d’événements globaux : clics, champs, clavier, visibilité (délégation).
import { actions as layoutA } from './layout.js';
import { actions as modalA } from './modal.js';
import { actions as settingsA } from './settings.js';
import { actions as detailsA } from './details.js';
import { actions as curvesA } from './curves.js';
import { actions as todayA } from './today.js';
import { actions as planA } from './plan.js';
import { actions as sessionA } from './session.js';
import { actions as stravaA } from './strava.js';
import { actions as calendarA } from './calendar.js';
import { actions as conditionsA } from './conditions.js';
import { changes as todayC } from './today.js';
import { changes as planC } from './plan.js';
import { changes as stravaC } from './strava.js';
import { changes as settingsC } from './settings.js';
import { bindHistory, closeModal, modals } from './modal.js';
import { bindInstall } from './settings.js';
import { render } from './layout.js';
import { ui } from '../state.js';
import { today } from '../utils/date.js';
import { $ } from './dom.js';

/** Actions des éléments `data-a`, regroupées par zone d'écran. */
const A = { ...layoutA, ...modalA, ...settingsA, ...detailsA, ...curvesA, ...todayA, ...planA, ...sessionA, ...stravaA, ...calendarA, ...conditionsA };
/** Réactions des champs `data-c`, regroupées par zone d'écran. */
const C = { ...todayC, ...planC, ...stravaC, ...settingsC };

/** Branche tous les écouteurs globaux (une seule fois, au démarrage). */
export function bindEvents() {
  bindHistory();
  bindInstall();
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
}
