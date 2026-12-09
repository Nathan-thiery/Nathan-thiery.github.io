// ui/dom.js — Petits utilitaires DOM (sélecteurs, lecture de champs, message d’erreur).

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const val = (root, n) => { const e = root.querySelector(`[name="${n}"]`); return e ? e.value : ''; };
export function showErr(root, msg) { const e = $('.err', root); if (e) e.textContent = msg; }
export function sheetOf(t) { return t.closest('.sheet') || document; }
