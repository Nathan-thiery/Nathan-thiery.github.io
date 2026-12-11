// ui/modal.js — Pile de fenêtres modales (avec le bouton « retour » du navigateur) et notifications (toast).
import { $ } from './dom.js';
import { esc } from '../utils/format.js';

export const modals = [];

let skipPop = 0;

export function openModal(m) { modals.push(m); try { history.pushState({ m: modals.length }, ''); } catch (e) {} renderModals(); }

export function closeModal(n = 1) {
  if (!modals.length) return;
  n = Math.min(n, modals.length);
  modals.length -= n;
  renderModals();
  try { skipPop++; history.go(-n); } catch (e) { skipPop--; }
}

export function renderModals() {
  const host = $('#modal');
  if (!modals.length) { host.innerHTML = ''; document.body.classList.remove('lock'); return; }
  const m = modals[modals.length - 1];
  host.innerHTML = `<div class="overlay"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${m.build()}</div></div>`;
  document.body.classList.add('lock');
  const sheet = $('.sheet', host);
  if (m.mount) m.mount(sheet);
  sheet.focus({ preventScroll: true });
}

export function confirmModal({ title, text, ok = 'Confirmer', danger = false, onOk }) {
  openModal({
    build: () => `<div class="mh"><h2>${esc(title)}</h2></div><p>${text}</p>
      <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn ${danger ? 'danger' : 'pri'}" data-a="modalOk">${esc(ok)}</button></div>`,
    onOk
  });
}

export function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  $('#toast').replaceChildren(el); setTimeout(() => el.remove(), 2600);
}

/** Branche le bouton « retour » du navigateur sur la pile de modales. */
export function bindHistory() {
  window.addEventListener('popstate', e => {
    if (skipPop > 0) { skipPop--; return; }
    const depth = (e.state && e.state.m) || 0;
    if (modals.length > depth) { modals.length = depth; renderModals(); }
  });
}


/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  close: () => closeModal(1),
  modalOk: () => { const m = modals[modals.length - 1]; if (m && m.onOk) m.onOk(); }
};
