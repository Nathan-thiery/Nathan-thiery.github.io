// state.js — état partagé de l'application : données (db), état de l'interface (ui) et accès aux séances/activités.
import { PAL } from './config.js';
import { today } from './utils/date.js';
import { load, save as persist } from './storage.js';

/**
 * @typedef {Object} Activity
 * @property {string} id - Identifiant unique.
 * @property {string} name - Nom affiché.
 * @property {string} color - Couleur #rrggbb.
 * @property {'distance'|'perf'|'qty'|'other'} type - Type de suivi (km, exercices, quantité, libre).
 * @property {'run'|'bike'|'other'} [sport] - Discipline (activités de type distance) : l'allure et les records ne concernent que la course.
 */

/**
 * @typedef {Object} Session
 * @property {string} id - Identifiant unique.
 * @property {string} date - Jour prévu (AAAA-MM-JJ).
 * @property {string} actId - Identifiant de l'activité.
 * @property {string} [info] - Indication libre.
 * @property {number} [km] - Distance prévue.
 * @property {string|null} [seriesId] - Série récurrente d'appartenance.
 * @property {boolean} done - Séance validée.
 * @property {string} [strava] - Clé d'import Strava (évite les doublons).
 * @property {Object} [result] - Résultat saisi à la validation (km, time, dplus, dminus, exos, qty, feeling, note).
 */

/**
 * @typedef {Object} AppData
 * @property {number} v - Version du format des données (1).
 * @property {Activity[]} activities
 * @property {Session[]} sessions
 * @property {Object<string, {sleep: number|null, meals: number|null}>} days - Conditions quotidiennes saisies, par date (heures de sommeil, nombre de repas).
 * @property {{id: string, days: number[]}[]} series - Séries de séances récurrentes (jours 0 = lundi).
 */

/** Données de l'utilisateur. Lecture seule depuis l'extérieur : pour remplacer l'objet, utiliser setDb().
 * @type {AppData} */
export let db = load();

/**
 * Remplace l'ensemble des données (import, « Tout effacer »).
 * @param {AppData} next
 */
export function setDb(next) { db = next; }

const t0 = new Date();
/** État de l'interface (page affichée, période, filtres…). Modifié par propriété, jamais réassigné. */
export const ui = {
  page: 'stats',
  day: today(), lastToday: today(),
  per: { unit: 'month', anchor: today() },
  chart: { cumul: false, planned: false },
  ex: { key: '', met: 'max' }, focus: '',
  cal: { view: 'month', y: t0.getFullYear(), m: t0.getMonth() },
  pd: { actId: '', mode: 'single', days: [0], weeks: 8, endType: 'weeks' }
};

let saveErrorHandler = () => {};
/** Définit la fonction appelée quand l'écriture dans le stockage échoue (ex. afficher un message). */
export function onSaveError(fn) { saveErrorHandler = fn; }

/** Enregistre db ; en cas d'échec, appelle le gestionnaire défini par onSaveError(). */
export function save() { if (!persist(db)) saveErrorHandler(); }

/** @param {string} id @returns {Session|undefined} Séance d'identifiant donné. */
export const getS = id => db.sessions.find(s => s.id === id);
/** @param {string} id @returns {Activity|undefined} Activité d'identifiant donné. */
export const getA = id => db.activities.find(a => a.id === id);
/** @param {string} id @returns {Activity} Activité, ou une activité factice « supprimée » si elle n'existe plus. */
export const act = id => getA(id) || { id: '', name: 'Activité supprimée', color: '#9aa7b8', type: 'other' };
/** @param {Session} s @returns {'done'|'missed'|'todo'} Réalisée, non réalisée (date passée) ou à faire. */
export const status = s => s.done ? 'done' : (s.date < today() ? 'missed' : 'todo');
/** @param {string} id @returns {string|undefined} Type de l'activité. */
/** @param {string} id @returns {string|null} Discipline d'une activité de distance (course par défaut), null pour les autres types. */
export const sportOf = id => { const a = getA(id); return a && a.type === 'distance' ? (a.sport || 'run') : null; };
/** @param {Session} s @returns {boolean} Vrai si la séance est un jour de repos. */
export const isRest = s => typeOf(s.actId) === 'rest';
export const typeOf = id => (getA(id) || {}).type;
/**
 * Trie des séances dans l'ordre des activités.
 * @param {Session[]} list
 * @returns {Session[]} Copie triée.
 */
export function sortedSessions(list) {
  const order = new Map(db.activities.map((a, i) => [a.id, i]));
  return list.slice().sort((a, b) => (order.get(a.actId) ?? 99) - (order.get(b.actId) ?? 99));
}
/** @returns {Map<string, Session[]>} Séances regroupées par date, triées par activité. */
export function byDate() {
  const m = new Map();
  db.sessions.forEach(s => { if (!m.has(s.date)) m.set(s.date, []); m.get(s.date).push(s); });
  m.forEach((v, k) => m.set(k, sortedSessions(v)));
  return m;
}
/** Retire les séries qui n'ont plus aucune séance. */
export function cleanSeries() { const alive = new Set(db.sessions.map(s => s.seriesId).filter(Boolean)); db.series = db.series.filter(x => alive.has(x.id)); }
/** @returns {string} Première couleur de la palette non utilisée (au hasard si toutes le sont). */
export function freeColor() { const used = new Set(db.activities.map(a => a.color)); return PAL.find(c => !used.has(c)) || PAL[Math.floor(Math.random() * PAL.length)]; }
