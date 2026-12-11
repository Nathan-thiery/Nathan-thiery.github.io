// ui/settings.js — Réglages : sauvegarde JSON, installation, effacement des données.
import { db, save, setDb } from '../state.js';
import { render } from './layout.js';
import { closeModal, confirmModal, openModal, toast } from './modal.js';
import { today } from '../utils/date.js';

function settingsModal() {
  return {
    build() {
      const n = db.sessions.length;
      return `<div class="mh"><h2>Données et réglages</h2></div>
        <div class="stack">
          <p class="mute">Tes données sont enregistrées sur cet appareil (${n} séance${n > 1 ? 's' : ''}, ${db.activities.length} activité${db.activities.length > 1 ? 's' : ''}). Pour les transférer entre ton PC et ton téléphone, exporte un fichier de sauvegarde puis importe-le sur l’autre appareil.</p>
          <div class="btns"><button class="btn" data-a="export">Exporter la sauvegarde</button><label class="btn" style="cursor:pointer">Importer une sauvegarde<input type="file" accept=".json,application/json" data-c="import" class="sr"></label></div>
          <div class="fld"><span class="lbl">Strava</span><label class="btn" style="cursor:pointer;justify-self:start">Importer mes courses (activities.csv)<input type="file" accept=".csv,text/csv" data-c="stravaFile" class="sr"></label>
            <p class="hint">Sur strava.com : Paramètres › Mon compte › « Télécharger ou supprimer votre compte » › demander l’archive. Décompresse le .zip reçu et choisis le fichier <b>activities.csv</b>. Seules les courses à pied sont importées ; un second import ne crée pas de doublons.</p></div>
          ${deferredInstall ? '<button class="btn pri" data-a="install">Installer l’application</button>' : '<p class="mute" style="font-size:13px">Pour installer l’application : sur Android, menu ⋮ de Chrome puis « Installer l’application » ; sur Windows, icône d’installation dans la barre d’adresse d’Edge ou de Chrome.</p>'}
          <button class="btn ghost danger" data-a="wipe" style="justify-self:start">Effacer toutes les données</button>
        </div><div class="mfoot"><button class="btn" data-a="close">Fermer</button></div>`;
    }
  };
}

let deferredInstall = null;

/** Mémorise l'événement d'installation proposé par le navigateur. */
export function bindInstall() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
}

/** Actions déclenchées par les éléments `data-a` de cette zone (voir events.js). */
export const actions = {
  settings: () => openModal(settingsModal()),
  export: () => {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cadence-sauvegarde-${today()}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Sauvegarde exportée');
  },
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeModal(1); },
  wipe: () => confirmModal({
    title: 'Effacer toutes les données ?', danger: true, ok: 'Tout effacer',
    text: 'Toutes les activités et toutes les séances seront supprimées de cet appareil. Pense à exporter une sauvegarde avant.',
    onOk: () => { setDb({ v: 1, activities: [], sessions: [], series: [] }); save(); closeModal(2); render(); toast('Données effacées'); }
  })
};

/** Réactions aux champs `data-c` de cette zone (voir events.js). */
export const changes = {
  import: t => {
    const f = t.files && t.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const o = JSON.parse(rd.result);
        if (!o || !Array.isArray(o.activities) || !Array.isArray(o.sessions)) throw 0;
        o.series = Array.isArray(o.series) ? o.series : [];
        confirmModal({
          title: 'Importer cette sauvegarde ?', danger: true, ok: 'Remplacer mes données',
          text: `Le fichier contient ${o.activities.length} activité${o.activities.length > 1 ? 's' : ''} et ${o.sessions.length} séance${o.sessions.length > 1 ? 's' : ''}. Elles <b>remplaceront</b> les données actuelles de cet appareil.`,
          onOk: () => { setDb(o); save(); closeModal(2); render(); toast('Sauvegarde importée'); }
        });
      } catch (e) { toast('Fichier invalide : ce n’est pas une sauvegarde Cadence.'); }
    };
    rd.readAsText(f); t.value = '';
  }
};
