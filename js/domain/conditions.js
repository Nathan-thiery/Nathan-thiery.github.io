// domain/conditions.js — Conditions quotidiennes (sommeil, repas) et réalisation de l'activité du jour.
import { GOAL } from '../config.js';
import { byDate, db, isRest } from '../state.js';
import { addDays, today } from '../utils/date.js';

/**
 * Conditions saisies pour un jour.
 *
 * @param {string} d - Date AAAA-MM-JJ.
 * @returns {{sleep: number|null, meals: number|null, set: boolean, met: boolean}} `set` : au moins une valeur saisie ; `met` : objectif atteint (sommeil et repas).
 */
export function dayCond(d) {
  const c = (db.days && db.days[d]) || {}, sleep = c.sleep ?? null, meals = c.meals ?? null;
  return { sleep, meals, set: sleep != null || meals != null, met: sleep != null && meals != null && sleep >= GOAL.sleep && meals >= GOAL.meals };
}

/**
 * Part des jours où l'objectif sommeil + repas est atteint, depuis le premier jour renseigné.
 *
 * @param {string} rs - Premier jour de la période.
 * @param {string} re - Dernier jour de la période.
 * @returns {{rate: number|null, days: number, met: number, sleepOk: number|null, mealsOk: number|null}} Taux de réussite (0 à 1, null s'il n'y a rien à mesurer) et détails.
 */
export function condStats(rs, re) {
  const dates = Object.keys(db.days || {}).filter(d => dayCond(d).set).sort();
  const end = re < today() ? re : today(), start = dates.length && dates[0] > rs ? dates[0] : rs;
  if (!dates.length || start > end) return { rate: null, days: 0, met: 0, sleepOk: null, mealsOk: null };
  let days = 0, met = 0, sl = 0, me = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const c = dayCond(d); days++;
    if (c.met) met++;
    if (c.sleep != null && c.sleep >= GOAL.sleep) sl++;
    if (c.meals != null && c.meals >= GOAL.meals) me++;
  }
  return { rate: met / days, days, met, sleepOk: sl / days, mealsOk: me / days };
}

/**
 * Réalisation de l'activité d'un jour : validée d'office s'il n'y a rien de prévu ou seulement un jour de repos.
 *
 * @param {string} [d] - Date (aujourd'hui par défaut).
 * @returns {{ok: boolean, todo: number, rest: boolean, none: boolean}} `todo` : séances restant à valider.
 */
export function dayStatus(d = today()) {
  const list = byDate().get(d) || [], real = list.filter(s => !isRest(s));
  return { ok: real.every(s => s.done), todo: real.filter(s => !s.done).length, rest: list.some(isRest), none: !list.length };
}
