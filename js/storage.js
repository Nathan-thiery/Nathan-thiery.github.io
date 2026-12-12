// storage.js — lecture/écriture du localStorage, validation et migrations du schéma.
import { APP_PREFIX, LEGACY_KEY, REST_COLOR, REST_ID, SCHEMA_VERSION, SPORTS, TYPES } from './config.js';

const KEY = `${APP_PREFIX}:data`;

/** @returns {import('./state.js').AppData} Données vides (premier lancement ou données illisibles). */
function defaultData() {
  return ensureRest({ v: 1, activities: [], sessions: [], series: [], days: {} });
}

/** Ajoute l'activité intégrée « Jour de repos » si elle manque. */
function ensureRest(data) {
  if (!data.activities.some(a => a.id === REST_ID)) data.activities.push({ id: REST_ID, name: 'Jour de repos', color: REST_COLOR, type: 'rest' });
  return data;
}

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const isId = x => typeof x === 'string' && ID_RE.test(x);
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** Nettoie un résultat de séance : garde les champs connus avec le bon type. */
function cleanResult(r) {
  if (r === null || r === undefined) return r;
  if (!isObj(r)) return {};
  const out = { ...r };
  ['km', 'time', 'dplus', 'dminus', 'qty', 'feeling'].forEach(k => { if (k in out) out[k] = num(out[k]); });
  if ('note' in out) out.note = typeof out.note === 'string' ? out.note : '';
  if ('exos' in out) {
    out.exos = Array.isArray(out.exos) ? out.exos.filter(isObj).map(e => ({ ...e, n: typeof e.n === 'string' ? e.n : '', s: num(e.s), r: num(e.r), k: num(e.k), p: num(e.p) })) : [];
  }
  return out;
}

/**
 * Valide et nettoie des données (chargement ou import d'une sauvegarde).
 * Les identifiants, dates, couleurs et types sont contrôlés car ils sont insérés dans des attributs HTML :
 * un élément invalide est ignoré (séance, activité) ou remplacé par une valeur sûre (couleur, type).
 * @param {*} r - Données brutes (objet issu de JSON.parse).
 * Ajoute aussi l'activité « Jour de repos » et les conditions quotidiennes (`days`) si elles manquent.
 * @returns {import('./state.js').AppData|null} Données propres, ou null si la forme générale est invalide.
 */
export function sanitize(r) {
  if (!isObj(r) || !Array.isArray(r.sessions) || !Array.isArray(r.activities)) return null;
  const activities = r.activities.filter(a => isObj(a) && isId(a.id)).map(a => ({
    ...a,
    name: String(a.name ?? '').slice(0, 100),
    color: typeof a.color === 'string' && COLOR_RE.test(a.color) ? a.color : '#9aa7b8',
    type: a.id === REST_ID ? 'rest' : Object.hasOwn(TYPES, a.type) ? a.type : 'other'
  })).map(a => { if (a.type === 'distance') a.sport = Object.hasOwn(SPORTS, a.sport) ? a.sport : 'run'; else delete a.sport; return a; });
  const sessions = r.sessions.filter(s => isObj(s) && isId(s.id) && typeof s.date === 'string' && DATE_RE.test(s.date) && isId(s.actId)).map(s => ({
    ...s,
    seriesId: isId(s.seriesId) ? s.seriesId : null,
    done: s.done === true,
    result: cleanResult(s.result)
  }));
  const series = (Array.isArray(r.series) ? r.series : []).filter(x => isObj(x) && isId(x.id)).map(x => ({
    ...x,
    days: Array.isArray(x.days) ? x.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : []
  }));
  const days = {};
  if (isObj(r.days)) Object.keys(r.days).forEach(d => {
    const c = r.days[d];
    if (DATE_RE.test(d) && isObj(c)) days[d] = { sleep: num(c.sleep), meals: num(c.meals) };
  });
  return ensureRest({ ...r, activities, sessions, series, days });
}

/** Lit une clé et renvoie son JSON, ou null si absente ou illisible. */
function readJSON(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (err) { return null; }
}

/** Migrations successives : la clé est la version de départ. */
const migrations = {
  // v2 → v3 : les activités de distance reçoivent une discipline (course à pied par défaut)
  2: data => ({ ...data, activities: (data.activities || []).map(a => (a && a.type === 'distance' && !a.sport ? { ...a, sport: 'run' } : a)) })
};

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
    const ok = sanitize(data);
    if (ok) return ok;
  }
  const old = sanitize(readJSON(LEGACY_KEY));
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
