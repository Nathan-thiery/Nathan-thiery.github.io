// utils/format.js — formatage et petites fonctions pures (texte, nombres, durées, couleurs).

/**
 * Complète un nombre à deux chiffres.
 *
 * @param {number} n - Nombre.
 * @returns {string} Texte.
 */
export const pad = n => String(n).padStart(2, '0');

/**
 * Échappe le HTML d'un texte avant de l'insérer dans une page.
 *
 * @param {*} s - Valeur (null et undefined donnent une chaîne vide).
 * @returns {string} Texte sûr.
 */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/**
 * Identifiant court aléatoire.
 *
 * @returns {string} Identifiant.
 */
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/**
 * Met la première lettre en majuscule.
 *
 * @param {string} s - Texte.
 * @returns {string} Texte.
 */
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Nombre au format français (2 décimales au plus).
 *
 * @param {number} n - Nombre.
 * @returns {string} Texte.
 */
export const nf = n => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/**
 * Durée en horloge.
 *
 * @param {number} t - Secondes.
 * @returns {string} « 1:23:45 » ou « 45:10 ».
 */
export const fmtClock = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };

/**
 * Durée en heures et minutes.
 *
 * @param {number} t - Secondes.
 * @returns {string} « 1 h 05 » ou « 45 min ».
 */
export const fmtDur = t => { t = Math.round(t / 60); const h = Math.floor(t / 60), m = t % 60; return h ? `${h} h ${pad(m)}` : `${m} min`; };

/**
 * Allure moyenne.
 *
 * @param {number} km - Distance.
 * @param {number} t - Secondes.
 * @returns {string} « m:ss » par km, ou chaîne vide.
 */
export const fmtPace = (km, t) => { if (!km || !t) return ''; const p = Math.round(t / km); return `${Math.floor(p / 60)}:${pad(p % 60)}`; };

/**
 * Couleur de texte lisible sur un fond donné.
 *
 * @param {string} hex - Couleur de fond #rrggbb.
 * @returns {string} Noir ou blanc.
 */
export function ink(hex) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#10131a' : '#ffffff'; }
