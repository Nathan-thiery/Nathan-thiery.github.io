// ui/dom.js — Petits utilitaires DOM (sélecteurs, lecture de champs, message d’erreur).

/**
 * Premier élément correspondant au sélecteur.
 *
 * @param {string} s - Sélecteur CSS.
 * @param {ParentNode} r - Racine de recherche (document par défaut).
 * @returns {Element|null} Élément trouvé.
 */
export const $ = (s, r = document) => r.querySelector(s);
/**
 * Tous les éléments correspondant au sélecteur.
 *
 * @param {string} s - Sélecteur CSS.
 * @param {ParentNode} r - Racine de recherche.
 * @returns {Element[]} Éléments trouvés.
 */
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
/**
 * Valeur d'un champ de formulaire désigné par son nom.
 *
 * @param {ParentNode} root - Conteneur.
 * @param {string} n - Attribut name du champ.
 * @returns {string} Valeur, ou chaîne vide si le champ n'existe pas.
 */
export const val = (root, n) => { const e = root.querySelector(`[name="${n}"]`); return e ? e.value : ''; };
/**
 * Affiche un message d'erreur dans la zone `.err` d'un conteneur.
 *
 * @param {ParentNode} root - Conteneur.
 * @param {string} msg - Message.
 */
export function showErr(root, msg) { const e = $('.err', root); if (e) e.textContent = msg; }
/**
 * Fenêtre modale contenant un élément.
 *
 * @param {Element} t - Élément.
 * @returns {Element|Document} La modale, ou le document.
 */
export function sheetOf(t) { return t.closest('.sheet') || document; }
