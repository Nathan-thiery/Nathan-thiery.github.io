// ui/blocks.js — Gabarits HTML réutilisables (grille de chiffres, tableaux, sections, boutons).
import { parse, shortDate } from '../utils/date.js';
import { nf } from '../utils/format.js';

/**
 * Message « pas de données ».
 *
 * @param {string} msg - Texte.
 * @returns {string} HTML.
 */
export const nodata = msg => `<p class="mute">${msg}</p>`;

/**
 * Nombre arrondi à une décimale, au format français.
 *
 * @param {number} v - Valeur.
 * @returns {string} Texte.
 */
export const fm = v => nf(Math.round(v * 10) / 10);

/**
 * Grille de chiffres clés.
 *
 * @param {Array<[string, string, string?]>} rows - Lignes [libellé, valeur, précision].
 * @returns {string} HTML.
 */
export const KP = rows => `<div class="kps">${rows.map(([l, v, s]) => `<div class="kp"><span>${l}</span><strong>${v}</strong>${s ? `<em>${s}</em>` : ''}</div>`).join('')}</div>`;

const lk = d => `role="button" tabindex="0" data-a="openDay" data-d="${d}"`;

/**
 * Tableau.
 *
 * @param {string} cols - Gabarit de colonnes CSS.
 * @param {string[]} head - En-têtes.
 * @param {string[]} rows - Lignes (voir TR).
 * @returns {string} HTML.
 */
export const TBL = (cols, head, rows) => `<div class="tbl" style="--cols:${cols}"><div class="tr th">${head.map(h => `<span>${h}</span>`).join('')}</div>${rows.join('')}</div>`;

/**
 * Ligne de tableau, cliquable si une date est donnée.
 *
 * @param {string[]} cells - Cellules.
 * @param {string} d - Date ouverte au clic.
 * @returns {string} HTML.
 */
export const TR = (cells, d) => `<div class="tr ${d ? 'lnkrow' : ''}" ${d ? lk(d) : ''}>${cells.map(c => `<span>${c}</span>`).join('')}</div>`;

/**
 * Section titrée.
 *
 * @param {string} t - Titre.
 * @param {string} b - Contenu HTML.
 * @returns {string} HTML.
 */
export const SEC = (t, b) => `<div class="sec"><h3>${t}</h3>${b}</div>`;

/**
 * Bouton qui ouvre une autre page.
 *
 * @param {string} label - Texte (HTML de confiance).
 * @param {string} attrs - Attributs data-* de destination.
 * @param {string} cls - Classes CSS.
 * @returns {string} HTML.
 */
export const goBtn = (label, attrs, cls = '') => `<button class="btn ${cls}" data-a="go" ${attrs}>${label}</button>`;

/**
 * Date courte avec l'année.
 *
 * @param {string} d - Date AAAA-MM-JJ.
 * @returns {string} Ex. « 3 déc. 2026 ».
 */
export const shortY = d => `${shortDate(d)} ${parse(d).getFullYear()}`;

/**
 * Écart en jours, lisible.
 *
 * @param {number|null} g - Jours.
 * @returns {string} Ex. « 3 j », ou « – ».
 */
export const gapTxt = g => g == null ? '–' : `${Math.max(1, Math.round(g))} j`;
