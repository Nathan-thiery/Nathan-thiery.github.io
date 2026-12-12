// ui/today.js — Page Jour et validation d’une séance.
import { DOWL, FEEL, MONTHS } from '../config.js';
import { act, byDate, db, getS, save, typeOf, ui } from '../state.js';
import { sessionCard } from './cards.js';
import { condCard } from './conditions.js';
import { $, $$, sheetOf, showErr, val } from './dom.js';
import { calIc, chevL, chevR, IC } from './icons.js';
import { render } from './layout.js';
import { closeModal, modals, openModal, toast } from './modal.js';
import { addDays, dow, longDate, parse, today } from '../utils/date.js';
import { cap, esc, fmtClock } from '../utils/format.js';
import { parseDur, parseInt0, parseNum } from '../utils/parse.js';

/**
 * Page Jour : séances du jour sélectionné.
 *
 * @returns {string} HTML de la page.
 */
export function pageToday() {
  const d = ui.day, list = byDate().get(d) || [], isT = d === today();
  const done = list.filter(s => s.done).length;
  const nav = `<div class="daynav">
    <button class="icon-btn" data-a="dayNav" data-d="-1" aria-label="Jour précédent">${chevL}</button>
    <button class="icon-btn" data-a="showPicker" aria-label="Choisir une date">${calIc}</button>
    <span class="pickwrap"><input type="date" id="dp" value="${d}" data-c="dayPick" tabindex="-1" aria-hidden="true"></span>
    <button class="icon-btn" data-a="dayNav" data-d="1" aria-label="Jour suivant">${chevR}</button>
    ${isT ? '' : '<button class="btn" data-a="dayToday">Aujourd’hui</button>'}</div>`;
  const dt = parse(d);
  const head = `<header class="head" style="margin-bottom:10px"><div style="flex:1"></div><div class="head-r"><button class="icon-btn" data-a="settings" aria-label="Données et réglages">${IC.gear}</button></div></header>
    <div class="dayhead"><div><h1 class="dayname">${cap(DOWL[dow(d)])}</h1><p class="daydate">${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}${isT ? ' · aujourd’hui' : ''}</p></div>${nav}</div>`;
  let body;
  if (!db.activities.some(a => a.type !== 'rest')) body = `<div class="empty"><span>Tu n’as pas encore créé d’activité.</span><button class="btn pri" data-a="nav" data-p="plan">Commencer dans Planifier</button></div>`;
  else if (!list.length) body = `<div class="empty"><span>Rien de prévu ce jour-là.</span><button class="btn pri" data-a="add" data-d="${d}">Ajouter une séance</button></div>`;
  else body = `<p class="mute" style="margin-bottom:12px">${list.length} séance${list.length > 1 ? 's' : ''} prévue${list.length > 1 ? 's' : ''} · ${done} validée${done > 1 ? 's' : ''}</p>
    <div class="scards">${list.map(s => sessionCard(s, 'today')).join('')}</div><button class="btn" data-a="add" data-d="${d}">＋ Ajouter une séance ce jour</button>`;
  return head + condCard(d) + body;
}

function validateModal(id) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const a = act(s.actId), r = s.result || {};
      const km = r.km != null ? r.km : (s.km != null ? s.km : '');
      const exos = (r.exos && r.exos.length) ? r.exos : [{ n: '' }];
      const names = [...new Set(db.sessions.flatMap(x => (x.result && x.result.exos) || []).map(e => e.n).filter(Boolean))];
      const cm = v => v == null ? '' : esc(String(v).replace('.', ','));
      let fields = '';
      if (a.type === 'distance') fields += `<div class="row2"><label class="f"><span>Nombre de km</span><input name="km" inputmode="decimal" autocomplete="off" placeholder="Ex. 10,5" value="${cm(km)}"></label>
        <label class="f"><span>Temps réalisé</span><input name="time" inputmode="numeric" autocomplete="off" placeholder="h:mm:ss ou mm:ss" value="${r.time ? fmtClock(r.time) : ''}"></label>
        <label class="f"><span>Dénivelé + (m)</span><input name="dplus" inputmode="decimal" autocomplete="off" placeholder="Ex. 250" value="${cm(r.dplus)}"></label>
        <label class="f"><span>Dénivelé − (m)</span><input name="dminus" inputmode="decimal" autocomplete="off" placeholder="Ex. 240" value="${cm(r.dminus)}"></label></div>`;
      if (a.type === 'qty') fields += `<label class="f"><span>Quantité</span><input name="qty" inputmode="numeric" autocomplete="off" placeholder="Ex. 150" value="${r.qty != null ? r.qty : ''}"></label>`;
      if (a.type === 'perf') fields += `<div class="fld"><span class="lbl">Exercices et performances</span><div id="exos">${exos.map(exoRow).join('')}</div><datalist id="exoNames">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button type="button" class="btn sm" data-a="addExo" style="justify-self:start">＋ Ajouter un exercice</button></div>`;
      fields += `<div class="fld"><span class="lbl">Ressenti</span><div class="feel">${FEEL.map((f, i) => `<button type="button" data-a="feel" data-v="${i + 1}" aria-pressed="${r.feeling === i + 1}"><span>${f[0]}</span>${f[1]}</button>`).join('')}</div></div>`;
      fields += `<label class="f"><span>${a.type === 'other' ? 'Détails de la séance' : 'Notes (facultatif)'}</span><textarea name="note" rows="3">${esc(r.note || '')}</textarea></label><p class="err"></p>`;
      return `<div class="mh"><i class="dot" style="--c:${a.color};width:16px;height:16px"></i><div><h2>${s.done ? 'Modifier les données' : 'Valider la séance'}</h2><p>${esc(a.name)} · ${esc(longDate(s.date))}</p></div></div>
        ${s.info ? `<details class="plan"><summary>Séance prévue</summary><p>${esc(s.info)}</p></details>` : ''}
        <div class="stack" data-id="${id}">${fields}</div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="confirmValidate" data-id="${id}">${s.done ? 'Enregistrer' : 'Valider'}</button></div>`;
    }
  };
}

function exoRow(e) {
  const c = v => v == null ? '' : esc(String(v).replace('.', ','));
  return `<div class="exo"><input name="en" list="exoNames" placeholder="Nom de l’exercice" aria-label="Nom de l’exercice" autocomplete="off" value="${esc(e.n || '')}">
    <button type="button" class="icon-btn" data-a="rmExo" aria-label="Retirer l’exercice">×</button>
    <input name="es" inputmode="numeric" placeholder="Séries" aria-label="Nombre de séries" autocomplete="off" value="${c(e.s)}">
    <input name="er" inputmode="numeric" placeholder="Répétitions" aria-label="Nombre de répétitions" autocomplete="off" value="${c(e.r)}">
    <input name="ek" inputmode="decimal" placeholder="Charge (kg)" aria-label="Charge en kg" autocomplete="off" value="${c(e.k)}">
    <input type="hidden" name="ep" value="${esc(e.p || '')}"></div>`;
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  dayNav: t => { ui.day = addDays(ui.day, +t.dataset.d); render(); },
  dayToday: () => { ui.day = today(); render(); },
  showPicker: () => { const i = $('#dp'); if (!i) return; try { i.showPicker(); } catch (e) { i.focus(); i.click(); } },
  gotoDay: t => { const n = modals.length; ui.day = t.dataset.d; ui.page = 'today'; closeModal(n); window.scrollTo(0, 0); render(); },
  validate: t => openModal(validateModal(t.dataset.id)),
  addExo: t => { const c = $('#exos', sheetOf(t)); c.insertAdjacentHTML('beforeend', exoRow({ n: '' })); c.lastElementChild.querySelector('input').focus(); },
  rmExo: t => { const c = t.closest('#exos'); if (c.children.length > 1) t.closest('.exo').remove(); else $$('input', t.closest('.exo')).forEach(i => i.value = ''); },
  feel: t => { const on = t.getAttribute('aria-pressed') === 'true'; $$('.feel button', t.parentElement).forEach(b => b.setAttribute('aria-pressed', 'false')); if (!on) t.setAttribute('aria-pressed', 'true'); },
  confirmValidate: t => {
    const s = getS(t.dataset.id), root = sheetOf(t); if (!s) return;
    const type = typeOf(s.actId), res = {};
    if (type === 'distance') {
      const time = parseDur(val(root, 'time'));
      if (Number.isNaN(time)) return showErr(root, 'Temps invalide : utilise h:mm:ss ou mm:ss (ex. 52:30).');
      const bad = ['km', 'dplus', 'dminus'].find(n => val(root, n).trim() && parseNum(val(root, n)) == null);
      if (bad) return showErr(root, 'Les km et dénivelés doivent être des nombres positifs.');
      res.km = parseNum(val(root, 'km')); res.time = time; res.dplus = parseNum(val(root, 'dplus')); res.dminus = parseNum(val(root, 'dminus'));
    }
    if (type === 'qty') {
      const q = parseInt0(val(root, 'qty'));
      if (val(root, 'qty').trim() && q == null) return showErr(root, 'La quantité doit être un entier positif.');
      res.qty = q;
    }
    if (type === 'perf') {
      const rows = $$('.exo', root);
      for (const r of rows) for (const n of ['es', 'er']) if (val(r, n).trim() && parseInt0(val(r, n)) == null) return showErr(root, 'Séries et répétitions doivent être des entiers positifs.');
      if (rows.some(r => val(r, 'ek').trim() && parseNum(val(r, 'ek')) == null)) return showErr(root, 'La charge doit être un nombre positif (kg).');
      res.exos = rows.map(r => ({ n: val(r, 'en').trim(), s: parseInt0(val(r, 'es')), r: parseInt0(val(r, 'er')), k: parseNum(val(r, 'ek')), p: val(r, 'ep').trim() })).filter(e => e.n || e.r != null || e.k != null || e.s != null || e.p);
    }
    const f = $('.feel [aria-pressed="true"]', root); res.feeling = f ? +f.dataset.v : null;
    res.note = val(root, 'note').trim();
    const wasDone = s.done;
    s.done = true; s.doneAt = Date.now(); s.result = res;
    save(); closeModal(1); render(); toast(wasDone ? 'Données enregistrées' : 'Séance validée ✔');
  },
  unvalidate: t => { const s = getS(t.dataset.id); if (!s) return; s.done = false; save(); render(); toast('Validation annulée'); }
};

/** Réactions aux champs `data-c` de cette zone (voir events.js). */
export const changes = {
  dayPick: t => { if (t.value) { ui.day = t.value; render(); } }
};
