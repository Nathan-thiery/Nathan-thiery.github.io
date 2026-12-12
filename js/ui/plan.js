// ui/plan.js — Page Planifier, formulaire de planification et gestion des activités.
import { DOW, PAL, SPORTS, TYPE_HELP, TYPE_LABELS, TYPES } from '../config.js';
import { act, cleanSeries, db, freeColor, getA, save, typeOf, ui } from '../state.js';
import { $, $$, sheetOf, showErr, val } from './dom.js';
import { pageHead, render } from './layout.js';
import { closeModal, confirmModal, openModal, toast } from './modal.js';
import { addDays, dn, dow, genDates, shortDate, today } from '../utils/date.js';
import { esc, uid } from '../utils/format.js';
import { parseNum } from '../utils/parse.js';

/**
 * Formulaire de planification d'une ou plusieurs séances.
 *
 * @param {string} date - Date proposée.
 * @param {boolean} forceDefaults - Ignore les choix mémorisés.
 * @returns {string} HTML.
 */
export function planForm(date, forceDefaults) {
  const d = ui.pd, t = today();
  const dt = date || t;
  const days = forceDefaults ? [dow(dt)] : d.days;
  const opts = `<option value="">Choisir une activité…</option>` + db.activities.map(a => `<option value="${a.id}" ${a.id === d.actId ? 'selected' : ''}>${esc(a.name)}</option>`).join('') + `<option value="__new">＋ Nouvelle activité…</option>`;
  return `<div class="planform" data-mode="${forceDefaults ? 'single' : d.mode}" data-end="${d.endType}" data-km="${typeOf(d.actId) === 'distance' ? 1 : 0}">
    <label class="f"><span>Activité</span><select name="act" data-c="planAct">${opts}</select></label>
    <div class="fld"><span class="lbl">Fréquence</span><div class="seg"><button type="button" data-a="planMode" data-v="single" aria-pressed="${(forceDefaults ? 'single' : d.mode) === 'single'}">Un seul jour</button><button type="button" data-a="planMode" data-v="rec" aria-pressed="${(forceDefaults ? 'single' : d.mode) === 'rec'}">Récurrente</button></div></div>
    <label class="f only-single"><span>Date</span><input type="date" name="date" value="${dt}"></label>
    <div class="only-rec stack">
      <div class="fld"><span class="lbl">Jours de la semaine</span><div class="days">${DOW.map((n, i) => `<button type="button" class="dbtn" data-a="planDay" data-i="${i}" aria-pressed="${days.includes(i)}">${n}</button>`).join('')}</div></div>
      <div class="row2"><label class="f"><span>À partir du</span><input type="date" name="start" value="${dt}" data-c="planPrev"></label>
        <div class="fld"><span class="lbl">Se termine</span><div class="seg"><button type="button" data-a="planEnd" data-v="weeks" aria-pressed="${d.endType === 'weeks'}">Après X semaines</button><button type="button" data-a="planEnd" data-v="date" aria-pressed="${d.endType === 'date'}">À une date</button></div></div></div>
      <label class="f end-weeks"><span>Nombre de semaines</span><input name="weeks" type="number" min="1" max="104" value="${d.weeks}" data-c="planPrev"></label>
      <label class="f end-date"><span>Date de fin</span><input type="date" name="end" value="${addDays(dt, 55)}" data-c="planPrev"></label>
      <p class="preview" aria-live="polite"></p>
    </div>
    <label class="f only-km"><span>Distance prévue en km (facultatif)</span><input name="km" inputmode="decimal" autocomplete="off" placeholder="Ex. 10"></label>
    <label class="f"><span>Déroulé de la séance (info)</span><textarea name="info" rows="4" placeholder="Ex. 15 min d’échauffement, 6 × 400 m allure 5 km, 10 min de retour au calme"></textarea></label>
    <p class="err"></p>
    <button class="btn pri block" data-a="addSessions">Ajouter au planning</button></div>`;
}

/**
 * Met à jour l'aperçu du nombre de séances créées par un formulaire de planification.
 *
 * @param {Element} root - Formulaire `.planform`.
 */
export function updatePreview(root) {
  const p = $('.preview', root); if (!p) return;
  if (root.dataset.mode !== 'rec') { p.textContent = ''; return; }
  const dates = recDates(root);
  p.textContent = dates.length ? `→ ${dates.length} séance${dates.length > 1 ? 's' : ''}, du ${shortDate(dates[0])} au ${shortDate(dates[dates.length - 1])}` : '';
}

function recDates(root) {
  const days = $$('.dbtn[aria-pressed="true"]', root).map(b => +b.dataset.i);
  const start = val(root, 'start'); if (!start || !days.length) return [];
  let end;
  if (root.dataset.end === 'weeks') { const w = parseInt(val(root, 'weeks'), 10); if (!w || w < 1) return []; end = addDays(start, Math.min(w, 104) * 7 - 1); }
  else { end = val(root, 'end'); if (!end || end < start) return []; }
  return genDates(start, days, end);
}

/**
 * Page Planifier : activités et formulaire de planification.
 *
 * @returns {string} HTML de la page.
 */
export function pagePlan() {
  const acts = db.activities.map(a => {
    const n = db.sessions.filter(s => s.actId === a.id).length;
    return `<div class="lrow" style="--c:${a.color}"><i class="dot"></i><div class="grow"><b>${esc(a.name)}</b><small>${TYPE_LABELS[a.type]} · ${n} séance${n > 1 ? 's' : ''}</small></div>${a.type === 'rest' ? '' : `<button class="btn sm" data-a="editAct" data-id="${a.id}">Modifier</button>`}</div>`;
  }).join('');
  const series = db.series.map(sr => {
    const ss = db.sessions.filter(s => s.seriesId === sr.id).sort((a, b) => a.date < b.date ? -1 : 1);
    if (!ss.length) return '';
    const a = act(ss[0].actId), dn = sr.days.slice().sort().map(i => DOW[i]).join(' · ');
    const nd = ss.filter(s => s.done).length;
    return `<div class="lrow" style="--c:${a.color}"><i class="dot"></i><div class="grow"><b>${esc(a.name)} · ${dn}</b><small>${shortDate(ss[0].date)} → ${shortDate(ss[ss.length - 1].date)} · ${ss.length} séances (${nd} validée${nd > 1 ? 's' : ''})</small></div>
      <button class="btn sm" data-a="editSeries" data-id="${sr.id}">Modifier</button><button class="btn sm ghost danger" data-a="delSeries" data-id="${sr.id}">Supprimer</button></div>`;
  }).join('');
  return pageHead('Planifier', 'Ajoute des séances à ton planning') +
    `<div class="plangrid"><section class="card"><h2>Nouvelle séance</h2>${planForm()}</section>
     <div class="sect-gap">
       <section class="card"><h2>Mes activités</h2>${acts || '<p class="mute" style="margin-bottom:12px">Aucune activité. Crée la première pour commencer.</p>'}<button class="btn ${db.activities.some(a => a.type !== 'rest') ? '' : 'pri'} block" data-a="newAct" style="margin-top:12px">＋ Nouvelle activité</button></section>
       <section class="card"><h2>Séries récurrentes</h2>${series || '<p class="mute">Aucune série pour le moment. Choisis « Récurrente » pour en créer une.</p>'}</section>
     </div></div>`;
}

function actModal(id) {
  return {
    build() {
      const a = id ? getA(id) : null;
      const color = a ? a.color : freeColor(), type = a ? a.type : 'distance', sport = (a && a.sport) || 'run';
      return `<div class="mh"><h2>${a ? 'Modifier l’activité' : 'Nouvelle activité'}</h2></div>
        <div class="stack" data-id="${id || ''}">
          <label class="f"><span>Titre</span><input name="name" maxlength="40" autocomplete="off" placeholder="Ex. Course à pied" value="${esc(a ? a.name : '')}"></label>
          <div class="fld"><span class="lbl">Couleur</span><div class="swatches">${PAL.map(c => `<button type="button" class="sw" style="--c:${c}" data-a="pickColor" data-col="${c}" aria-pressed="${c === color}" aria-label="Couleur ${c}"></button>`).join('')}<input type="color" name="pick" value="${color}" data-c="customColor" aria-label="Couleur personnalisée"></div><input type="hidden" name="color" value="${color}"></div>
          <div class="fld"><span class="lbl">Type de données saisies à la validation</span>
            ${Object.keys(TYPES).map(k => `<label class="opt"><input type="radio" name="type" value="${k}" ${k === type ? 'checked' : ''}><span><b>${TYPES[k]}</b><small>${TYPE_HELP[k]}</small></span></label>`).join('')}</div>
          <div class="fld sportfld"><span class="lbl">Discipline (l’allure et les records ne concernent que la course à pied)</span>
            ${Object.keys(SPORTS).map(k => `<label class="opt"><input type="radio" name="sport" value="${k}" ${k === sport ? 'checked' : ''}><span><b>${SPORTS[k]}</b></span></label>`).join('')}</div>
          <p class="mute" style="font-size:13px">Le ressenti est demandé pour toutes les activités.</p>
          <p class="err"></p></div>
        <div class="mfoot">${a ? `<button class="btn ghost danger" data-a="delAct" data-id="${id}" style="margin-right:auto">Supprimer</button>` : ''}<button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="saveAct" data-id="${id || ''}">${a ? 'Enregistrer' : 'Créer l’activité'}</button></div>`;
    }
  };
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  planMode: t => { const r = t.closest('.planform'); r.dataset.mode = t.dataset.v; ui.pd.mode = t.dataset.v; $$('[data-a="planMode"]', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); updatePreview(r); },
  planEnd: t => { const r = t.closest('.planform'); r.dataset.end = t.dataset.v; ui.pd.endType = t.dataset.v; $$('[data-a="planEnd"]', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); updatePreview(r); },
  planDay: t => { t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); updatePreview(t.closest('.planform')); },
  addSessions: t => {
    const r = t.closest('.planform'), actId = val(r, 'act');
    if (!actId) return showErr(r, 'Choisis une activité.');
    const type = typeOf(actId), km = type === 'distance' ? parseNum(val(r, 'km')) : null, info = val(r, 'info').trim();
    let dates;
    if (r.dataset.mode === 'single') { const d = val(r, 'date'); if (!d) return showErr(r, 'Choisis une date.'); dates = [d]; }
    else {
      if (!$$('.dbtn[aria-pressed="true"]', r).length) return showErr(r, 'Choisis au moins un jour de la semaine.');
      if (!val(r, 'start')) return showErr(r, 'Choisis une date de début.');
      dates = recDates(r);
      if (!dates.length) return showErr(r, 'Aucune date ne correspond à ces réglages. Vérifie la fin de la série.');
    }
    let seriesId = null;
    if (dates.length > 1 || r.dataset.mode === 'rec') {
      seriesId = uid();
      db.series.push({ id: seriesId, days: $$('.dbtn[aria-pressed="true"]', r).map(b => +b.dataset.i) });
    }
    const isRestAct = type === 'rest';   // un jour de repos est validé d'office
    dates.forEach(d => db.sessions.push({ id: uid(), date: d, actId, info, km, seriesId, done: isRestAct, result: null }));
    ui.pd.actId = actId; ui.pd.days = $$('.dbtn[aria-pressed="true"]', r).map(b => +b.dataset.i); ui.pd.weeks = parseInt(val(r, 'weeks'), 10) || 8;
    save();
    if (t.closest('.sheet')) closeModal(1);
    render(); toast(`${dates.length} séance${dates.length > 1 ? 's' : ''} ajoutée${dates.length > 1 ? 's' : ''}`);
  },
  newAct: () => openModal(actModal(null)),
  editAct: t => { if (typeOf(t.dataset.id) !== 'rest') openModal(actModal(t.dataset.id)); },
  pickColor: t => { const r = sheetOf(t); $$('.sw', r).forEach(b => b.setAttribute('aria-pressed', String(b === t))); r.querySelector('[name=color]').value = t.dataset.col; r.querySelector('[name=pick]').value = t.dataset.col; },
  saveAct: t => {
    const r = sheetOf(t), id = t.dataset.id, name = val(r, 'name').trim(), color = val(r, 'color');
    const type = (r.querySelector('[name=type]:checked') || {}).value || 'other';
    if (!name) return showErr(r, 'Donne un titre à l’activité.');
    if (db.activities.some(a => a.id !== id && a.name.toLowerCase() === name.toLowerCase())) return showErr(r, 'Une activité porte déjà ce titre.');
    const sport = (r.querySelector('[name=sport]:checked') || {}).value || 'run';
    if (id) { const a = getA(id); a.name = name; a.color = color; a.type = type; if (type === 'distance') a.sport = sport; else delete a.sport; }
    else { const a = { id: uid(), name, color, type }; if (type === 'distance') a.sport = sport; db.activities.push(a); ui.pd.actId = a.id; }
    save(); closeModal(1); render(); toast(id ? 'Activité modifiée' : 'Activité créée');
  },
  delAct: t => {
    const id = t.dataset.id, a = getA(id), n = db.sessions.filter(s => s.actId === id).length;
    confirmModal({
      title: 'Supprimer cette activité ?', danger: true, ok: 'Supprimer',
      text: n ? `« ${esc(a.name)} » et ses <b>${n} séance${n > 1 ? 's' : ''}</b> (planifiées ou validées) seront supprimées définitivement.` : `« ${esc(a.name)} » sera supprimée.`,
      onOk: () => { db.sessions = db.sessions.filter(s => s.actId !== id); db.activities = db.activities.filter(x => x.id !== id); if (ui.pd.actId === id) ui.pd.actId = ''; cleanSeries(); save(); closeModal(2); render(); toast('Activité supprimée'); }
    });
  }
};

/** Réactions aux champs `data-c` de cette zone (voir events.js). */
export const changes = {
  planAct: t => {
    const r = t.closest('.planform');
    if (t.value === '__new') { t.value = ui.pd.actId || ''; openModal(actModal(null)); return; }
    ui.pd.actId = t.value; r.dataset.km = typeOf(t.value) === 'distance' ? 1 : 0;
  },
  editAct: t => { t.closest('.planform').dataset.km = typeOf(t.value) === 'distance' ? 1 : 0; },
  planPrev: t => updatePreview(t.closest('.planform')),
  customColor: t => { const r = sheetOf(t); r.querySelector('[name=color]').value = t.value; $$('.sw', r).forEach(b => b.setAttribute('aria-pressed', 'false')); }
};
