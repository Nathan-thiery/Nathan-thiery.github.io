// ui/strava.js — Import des courses depuis l’export CSV Strava.
import { db, freeColor, save } from '../state.js';
import { sheetOf, showErr, val } from './dom.js';
import { render } from './layout.js';
import { closeModal, openModal, toast } from './modal.js';
import { esc, uid } from '../utils/format.js';
import { parseStrava } from '../utils/strava.js';

let stravaPending = null;

function stravaModal() {
  return {
    build() {
      const p = stravaPending, have = new Set(db.sessions.map(s => s.strava).filter(Boolean));
      const fresh = p.runs.filter(r => !have.has(r.key));
      const dActs = db.activities.filter(a => a.type === 'distance');
      p.fresh = fresh;
      const opts = dActs.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('') + `<option value="__new" ${dActs.length ? '' : 'selected'}>＋ Créer « Course à pied »</option>`;
      return `<div class="mh"><h2>Import Strava</h2></div>
        <div class="stack"><p>${p.runs.length} course${p.runs.length > 1 ? 's' : ''} à pied trouvée${p.runs.length > 1 ? 's' : ''} sur ${p.total} activité${p.total > 1 ? 's' : ''} du fichier. <b>${fresh.length}</b> nouvelle${fresh.length > 1 ? 's' : ''}${p.runs.length - fresh.length ? `, ${p.runs.length - fresh.length} déjà importée${p.runs.length - fresh.length > 1 ? 's' : ''} (ignorée${p.runs.length - fresh.length > 1 ? 's' : ''})` : ''}.</p>
        ${fresh.length ? `<label class="f"><span>Ajouter ces sorties à l’activité</span><select name="target">${opts}</select></label>
        <p class="hint">Chaque sortie devient une séance déjà validée avec ses km, son temps et son dénivelé (+/− si présents dans le fichier).</p>` : ''}
        <p class="err"></p></div>
        <div class="mfoot"><button class="btn ghost" data-a="close">Annuler</button>${fresh.length ? '<button class="btn pri" data-a="stravaGo">Importer</button>' : ''}</div>`;
    }
  };
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  stravaGo: t => {
    const root = sheetOf(t), p = stravaPending; if (!p) return;
    let actId = val(root, 'target');
    if (actId === '__new') {
      let name = 'Course à pied', i = 2;
      while (db.activities.some(a => a.name.toLowerCase() === name.toLowerCase())) name = `Course à pied ${i++}`;
      const a = { id: uid(), name, color: freeColor(), type: 'distance' }; db.activities.push(a); actId = a.id;
    }
    if (!actId) return showErr(root, 'Choisis une activité.');
    p.fresh.forEach(r => db.sessions.push({ id: uid(), date: r.date, actId, info: r.name ? `Strava : ${r.name}` : 'Importé de Strava', km: null, seriesId: null, done: true, doneAt: Date.now(), strava: r.key,
      result: { km: r.km, time: r.time, dplus: r.dplus, dminus: r.dminus, feeling: null, note: '' } }));
    const n = p.fresh.length; stravaPending = null;
    save(); closeModal(2); render(); toast(`${n} course${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}`);
  }
};

/** Réactions aux champs `data-c` de cette zone (voir events.js). */
export const changes = {
  stravaFile: t => {
    const f = t.files && t.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { stravaPending = parseStrava(String(rd.result)); openModal(stravaModal()); }
      catch (e) { toast('Fichier non reconnu : choisis le fichier activities.csv de l’export Strava.'); }
    };
    rd.readAsText(f); t.value = '';
  }
};
