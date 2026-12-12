// ui/conditions.js — Conditions du jour (sommeil, repas) : carte, fenêtre de saisie et enregistrement.
import { GOAL } from '../config.js';
import { db, save } from '../state.js';
import { dayCond } from '../domain/conditions.js';
import { showErr, sheetOf, val } from './dom.js';
import { render } from './layout.js';
import { closeModal, openModal, toast } from './modal.js';
import { longDate } from '../utils/date.js';
import { cap, esc, nf } from '../utils/format.js';
import { parseNum } from '../utils/parse.js';

/**
 * Résumé court des conditions d'un jour (« Sommeil 7,5 h ✔ · Repas 3 ✔ »).
 *
 * @param {string} d - Date AAAA-MM-JJ.
 * @returns {string} Texte.
 */
export function condText(d) {
  const c = dayCond(d), ok = (v, g) => (v != null && v >= g ? ' ✔' : '');
  return `Sommeil ${c.sleep != null ? nf(c.sleep) + ' h' : '–'}${ok(c.sleep, GOAL.sleep)} · Repas ${c.meals != null ? c.meals : '–'}${ok(c.meals, GOAL.meals)}`;
}

/**
 * Carte « Conditions du jour » (page Jour et fenêtre d'un jour du calendrier).
 *
 * @param {string} d - Date AAAA-MM-JJ.
 * @returns {string} HTML.
 */
export function condCard(d) {
  const c = dayCond(d);
  return `<section class="cond ${c.met ? 'met' : ''}"><div><b>Conditions du jour</b><span>${esc(condText(d))}</span><small>Objectif : au moins ${GOAL.sleep} h de sommeil et ${GOAL.meals} repas${c.met ? ' · atteint ✔' : ''}</small></div><button class="btn sm" data-a="conds" data-d="${d}">${c.set ? 'Modifier' : 'Renseigner'}</button></section>`;
}

/**
 * Fenêtre de saisie du sommeil et des repas d'un jour.
 *
 * @param {string} d - Date AAAA-MM-JJ.
 * @returns {{build: Function}} Description de la modale.
 */
function condModal(d) {
  return {
    build() {
      const c = dayCond(d), cm = v => v == null ? '' : esc(String(v).replace('.', ','));
      return `<div class="mh"><div><h2>Conditions du jour</h2><p>${esc(cap(longDate(d)))}</p></div></div>
        <div class="stack" data-d="${d}">
          <div class="row2"><label class="f"><span>Sommeil (heures)</span><input name="sleep" inputmode="decimal" autocomplete="off" placeholder="Ex. 7,5" value="${cm(c.sleep)}"></label>
          <label class="f"><span>Nombre de repas</span><input name="meals" inputmode="numeric" autocomplete="off" placeholder="Ex. 3" value="${cm(c.meals)}"></label></div>
          <p class="mute" style="font-size:13px">Objectif rempli : au moins ${GOAL.sleep} h de sommeil et ${GOAL.meals} repas. Laisse vide pour effacer.</p>
          <p class="err"></p></div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="saveConds" data-d="${d}">Enregistrer</button></div>`;
    }
  };
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  conds: t => openModal(condModal(t.dataset.d)),
  saveConds: t => {
    const r = sheetOf(t), d = t.dataset.d, rs = val(r, 'sleep').trim(), rm = val(r, 'meals').trim();
    const sleep = rs ? parseNum(rs) : null, meals = rm ? (/^\d+$/.test(rm) ? +rm : NaN) : null;
    if (rs && (sleep === null || sleep > 24)) return showErr(r, 'Le sommeil doit être un nombre d’heures entre 0 et 24.');
    if (Number.isNaN(meals) || (meals != null && meals > 12)) return showErr(r, 'Le nombre de repas doit être un entier entre 0 et 12.');
    if (sleep == null && meals == null) Reflect.deleteProperty(db.days, d); else db.days[d] = { sleep, meals };
    save(); closeModal(1); render(); toast('Conditions enregistrées');
  }
};
