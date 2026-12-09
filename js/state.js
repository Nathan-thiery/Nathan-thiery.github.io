// state.js — état partagé de l'application : données (db), état de l'interface (ui) et accès aux séances/activités.
import { PAL } from './config.js';
import { today } from './utils/date.js';
import { load, save as persist } from './storage.js';

/** Données de l'utilisateur. Lecture seule depuis l'extérieur : pour remplacer l'objet, utiliser setDb(). */
export let db = load();

/** Remplace l'ensemble des données (import, « Tout effacer »). */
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

export const getS = id => db.sessions.find(s => s.id === id);
export const getA = id => db.activities.find(a => a.id === id);
export const act = id => getA(id) || { id: '', name: 'Activité supprimée', color: '#9aa7b8', type: 'other' };
export const status = s => s.done ? 'done' : (s.date < today() ? 'missed' : 'todo');
export const typeOf = id => (getA(id) || {}).type;
export function sortedSessions(list) {
  const order = new Map(db.activities.map((a, i) => [a.id, i]));
  return list.slice().sort((a, b) => (order.get(a.actId) ?? 99) - (order.get(b.actId) ?? 99));
}
export function byDate() {
  const m = new Map();
  db.sessions.forEach(s => { if (!m.has(s.date)) m.set(s.date, []); m.get(s.date).push(s); });
  m.forEach((v, k) => m.set(k, sortedSessions(v)));
  return m;
}
export function cleanSeries() { const alive = new Set(db.sessions.map(s => s.seriesId).filter(Boolean)); db.series = db.series.filter(x => alive.has(x.id)); }
export function freeColor() { const used = new Set(db.activities.map(a => a.color)); return PAL.find(c => !used.has(c)) || PAL[Math.floor(Math.random() * PAL.length)]; }
