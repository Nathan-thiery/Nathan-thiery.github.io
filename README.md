# Cadence – carnet de séances

Application web (PWA) pour planifier, valider et analyser ses séances de sport : course, musculation, corde, activités libres. Les données restent dans le navigateur, sans compte ni serveur.
Lien : https://nathan-thiery.github.io/

## Fonctionnalités
- **Stats** : tableau de bord de la période (semaine, mois, trimestre, année, tout) avec régularité, série de semaines, ressenti, kilomètres, temps, dénivelé et charges ; chaque vignette ouvre une mini-page de détail.
- **Courbes** : évolution des kilomètres, de l'allure, du ressenti et des charges par exercice (charge max, volume, 1RM estimé).
- **Jour** : séances du jour, validation avec résultat (km, temps, dénivelé, exercices, quantité, ressenti, note).
- **Planifier** : activités personnalisées, séances uniques ou récurrentes (séries), modification d'une séance ou de toute une série.
- **Calendrier** : vue mois et année.
- **PR** : records de distance, allures et meilleures charges, calculés automatiquement.
- **Import Strava** : lecture du fichier `activities.csv` de l'export Strava (courses à pied).
- **Sauvegarde** : export et import JSON, effacement des données.
- **Hors connexion** : installable, fonctionne sans réseau (service worker).

## Lancer en local
Les modules ES ne fonctionnent pas en double-cliquant sur `index.html` : il faut un serveur.

```
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000

## Structure du projet
```
index.html              squelette HTML (aucune logique)
manifest.webmanifest    configuration PWA
sw.js                   service worker (réseau d'abord, cache en secours)
.nojekyll               désactive Jekyll sur GitHub Pages
css/                    base (variables), layout (structure), components (composants)
assets/icons/           icônes de l'application
js/
├── main.js             point d'entrée : branche les événements et démarre
├── config.js           constantes (types, palette, libellés, clés de stockage)
├── state.js            état partagé : données (db), état de l'interface (ui), accès aux séances
├── storage.js          seul module qui touche au localStorage : validation, migration
├── utils/              fonctions pures (dates, formatage, saisies, CSV Strava, échelles de graphiques)
├── domain/             calculs métier sur les séances (périodes, statistiques, séries)
└── ui/                 rendu HTML et actions, un fichier par zone d'écran
                        (layout, modal, stats, curves, today, plan, calendar, records, settings…)
```

Règles de dépendance : `utils/` n'importe que `utils/` et `config.js` ; `storage.js` ne touche pas au DOM ; `ui/` passe par `state.js` et n'accède jamais au `localStorage`.

## Données
- Clé `cadence:data` : `{ "version": 2, "data": { v, activities, sessions, series } }`.
- Schéma : version 2 (enveloppe). L'ancienne clé `cadence.v1` (version 1, sans enveloppe) est reprise automatiquement au premier chargement, puis supprimée une fois la nouvelle clé écrite.
- `activities` : `{ id, name, color, type }` avec `type` parmi `distance`, `perf`, `qty`, `other`.
- `sessions` : `{ id, date (AAAA-MM-JJ), actId, info, km, seriesId, done, result, … }` ; `result` dépend du type (km/temps/dénivelé, exercices, quantité) et contient ressenti et note.
- `series` : `{ id, days }` (jours 0 = lundi).
- Les identifiants, dates, couleurs et types sont validés au chargement et à l'import d'une sauvegarde.

## Conventions
- Code et commentaires en français, un commentaire de rôle en tête de chaque fichier, JSDoc sur les fonctions exportées.
- Commits au format Conventional Commits : type en anglais, description en français à l'impératif, sans point final (`refactor(ui): …`).
- Tout texte venant de l'utilisateur ou d'un fichier importé est échappé avant d'être inséré dans le HTML (`esc()`).
- Aucune clé de stockage sans préfixe `cadence`, jamais de `localStorage.clear()` (origine partagée avec d'autres applications).
