// ui/session.js — Modification et suppression d’une séance ou d’une série.
import { act, cleanSeries, db, getS, save, typeOf } from '../state.js';
import { sheetOf, showErr, val } from './dom.js';
import { render } from './layout.js';
import { closeModal, confirmModal, openModal, toast } from './modal.js';
import { longDate } from '../utils/date.js';
import { esc } from '../utils/format.js';
import { parseNum } from '../utils/parse.js';

function targets(s, scope) {
  if (!s.seriesId || scope === 'one') return [s];
  return db.sessions.filter(x => x.seriesId === s.seriesId && !x.done && (scope === 'all' || x.date >= s.date));
}

function scopeOpts(name, current) {
  return [['one', 'Cette séance uniquement'], ['next', 'Cette séance et les suivantes'], ['all', 'Toute la série']]
    .map(([v, l]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === current ? 'checked' : ''}><span><b>${l}</b></span></label>`).join('');
}

function editModal(id, fixed) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const inSeries = !!s.seriesId, scope = fixed ? 'all' : 'one';
      const opts = db.activities.map(a => `<option value="${a.id}" ${a.id === s.actId ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
      const a = act(s.actId);
      return `<div class="mh"><i class="dot" style="--c:${a.color};width:16px;height:16px"></i><div><h2>${fixed ? 'Modifier la série' : 'Modifier la séance'}</h2><p>${fixed ? 'Les séances déjà validées ne sont pas modifiées.' : esc(longDate(s.date))}</p></div></div>
        <div class="stack planform ef" data-km="${a.type === 'distance' ? 1 : 0}" data-scope="${scope}" data-mode="single" data-end="weeks" data-id="${id}">
          ${inSeries && !fixed ? `<div class="fld"><span class="lbl">Appliquer à</span>${scopeOpts('scope', 'one')}<small class="mute" id="scopeNote" hidden>Les séances déjà validées de la série ne sont pas modifiées.</small></div>` : ''}
          <label class="f"><span>Activité</span><select name="act" data-c="editAct">${opts}</select></label>
          ${fixed ? '' : `<label class="f only-one"><span>Date</span><input type="date" name="date" value="${s.date}"></label>`}
          <label class="f only-km"><span>Distance prévue en km</span><input name="km" inputmode="decimal" autocomplete="off" value="${s.km != null ? esc(String(s.km).replace('.', ',')) : ''}"></label>
          <label class="f"><span>Déroulé de la séance (info)</span><textarea name="info" rows="5">${esc(s.info || '')}</textarea></label>
          <p class="err"></p></div>
        <div class="mfoot"><button class="btn ghost danger" data-a="delS" data-id="${id}" data-fixed="${fixed ? 1 : 0}" style="margin-right:auto">Supprimer</button><button class="btn ghost" data-a="close">Annuler</button><button class="btn pri" data-a="saveEdit" data-id="${id}" data-fixed="${fixed ? 1 : 0}">Enregistrer</button></div>`;
    }
  };
}

function delModal(id, fixed) {
  return {
    build() {
      const s = getS(id); if (!s) return '<p>Séance introuvable.</p>';
      const a = act(s.actId);
      if (!s.seriesId || fixed) {
        const n = fixed ? targets(s, 'all').length : 1;
        return `<div class="mh"><h2>${fixed ? 'Supprimer la série ?' : 'Supprimer cette séance ?'}</h2></div>
          <p>${fixed ? `${n} séance${n > 1 ? 's' : ''} non validée${n > 1 ? 's' : ''} de « ${esc(a.name)} » ${n > 1 ? 'seront supprimées' : 'sera supprimée'}. Les séances déjà validées sont conservées.` : `« ${esc(a.name)} » du ${esc(longDate(s.date))} sera supprimée${s.done ? ', ainsi que les données saisies' : ''}.`}</p>
          <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn danger" data-a="confirmDel" data-id="${id}" data-fixed="${fixed ? 1 : 0}">Supprimer</button></div>`;
      }
      return `<div class="mh"><h2>Supprimer une séance récurrente</h2></div>
        <div class="stack" data-id="${id}"><div class="fld">${scopeOpts('scope', 'one')}</div><p class="mute" style="font-size:13px">Les séances déjà validées de la série sont conservées.</p></div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button><button class="btn danger" data-a="confirmDel" data-id="${id}" data-fixed="0">Supprimer</button></div>`;
    }
  };
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  editS: t => openModal(editModal(t.dataset.id, false)),
  editSeries: t => {
    const ss = db.sessions.filter(s => s.seriesId === t.dataset.id).sort((a, b) => a.date < b.date ? -1 : 1);
    const first = ss.find(s => !s.done) || ss[0]; if (first) openModal(editModal(first.id, true));
  },
  saveEdit: t => {
    const r = sheetOf(t), s = getS(t.dataset.id), fixed = t.dataset.fixed === '1'; if (!s) return;
    const actId = val(r, 'act'), type = typeOf(actId);
    const scope = fixed ? 'all' : ((r.querySelector('[name=scope]:checked') || {}).value || 'one');
    const km = type === 'distance' ? parseNum(val(r, 'km')) : null, info = val(r, 'info').trim();
    if (scope === 'one') { const d = val(r, 'date') || s.date; Object.assign(s, { actId, info, km, date: d }); }
    else {
      const list = targets(s, scope);
      if (!list.length) return showErr(r, 'Aucune séance non validée à modifier.');
      list.forEach(x => Object.assign(x, { actId, info, km }));
    }
    save(); closeModal(1); render(); toast('Modifications enregistrées');
  },
  delS: t => openModal(delModal(t.dataset.id, t.dataset.fixed === '1')),
  confirmDel: t => {
    const r = sheetOf(t), s = getS(t.dataset.id), fixed = t.dataset.fixed === '1'; if (!s) return;
    const scope = fixed ? 'all' : ((r.querySelector('[name=scope]:checked') || {}).value || 'one');
    if (scope === 'one') db.sessions = db.sessions.filter(x => x.id !== s.id);
    else {
      const gone = new Set(targets(s, scope).map(x => x.id));
      db.sessions = db.sessions.filter(x => !gone.has(x.id));
      if (scope === 'all') db.sessions.forEach(x => { if (x.seriesId === s.seriesId) x.seriesId = null; });
    }
    cleanSeries(); save(); closeModal(2); render(); toast('Supprimé');
  },
  delSeries: t => {
    const id = t.dataset.id, ss = db.sessions.filter(s => s.seriesId === id), todo = ss.filter(s => !s.done).length, kept = ss.length - todo;
    confirmModal({
      title: 'Supprimer cette série ?', danger: true, ok: 'Supprimer',
      text: `${todo} séance${todo > 1 ? 's' : ''} non validée${todo > 1 ? 's' : ''} ${todo > 1 ? 'seront supprimées' : 'sera supprimée'}.${kept ? ` Les ${kept} séance${kept > 1 ? 's' : ''} déjà validée${kept > 1 ? 's' : ''} ${kept > 1 ? 'sont conservées' : 'est conservée'}.` : ''}`,
      onOk: () => { db.sessions = db.sessions.filter(s => !(s.seriesId === id && !s.done)); db.sessions.forEach(s => { if (s.seriesId === id) s.seriesId = null; }); cleanSeries(); save(); closeModal(1); render(); toast('Série supprimée'); }
    });
  }
};
