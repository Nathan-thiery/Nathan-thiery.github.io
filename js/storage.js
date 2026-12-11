// storage.js — lecture/écriture du localStorage, validation et migrations du schéma.
import { APP_PREFIX, LEGACY_KEY, SCHEMA_VERSION } from './config.js';

const KEY = `${APP_PREFIX}:data`;

/** @returns {import('./state.js').AppData} Données vides (premier lancement ou données illisibles). */
function defaultData() {
  return { v: 1, activities: [], sessions: [], series: [] };
}

/** Vérifie la forme minimale des données et complète les champs optionnels. */
function normalize(r) {
  if (r && Array.isArray(r.sessions) && Array.isArray(r.activities)) { r.series = r.series || []; return r; }
  return null;
}

/** Lit une clé et renvoie son JSON, ou null si absente ou illisible. */
function readJSON(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (err) { return null; }
}

/** Migrations successives : la clé est la version de départ. */
const migrations = {};

/**
 * Charge les données sauvegardées, migrées vers la version courante.
 * Reprend au passage les données de l'ancienne clé « cadence.v1 » : elles sont
 * recopiées sous la nouvelle clé, puis l'ancienne n'est supprimée qu'après une écriture réussie.
 * @returns {import('./state.js').AppData} Données valides, ou l'état par défaut si absentes ou corrompues.
 */
export function load() {
  const env = readJSON(KEY);
  if (env && typeof env.version === 'number') {
    let { version, data } = env;
    while (version < SCHEMA_VERSION && migrations[version]) data = migrations[version++](data);
    const ok = normalize(data);
    if (ok) return ok;
  }
  const old = normalize(readJSON(LEGACY_KEY));
  if (old) { if (save(old)) { try { localStorage.removeItem(LEGACY_KEY); } catch (err) { /* sans gravité */ } } return old; }
  return defaultData();
}

/**
 * Sauvegarde les données.
 * @param {import('./state.js').AppData} data
 * @returns {boolean} false si l'écriture a échoué (quota, navigation privée).
 */
export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: SCHEMA_VERSION, data }));
    return true;
  } catch (err) {
    console.error('Échec de sauvegarde', err);
    return false;
  }
}
