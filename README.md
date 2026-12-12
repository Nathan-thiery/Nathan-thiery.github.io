# Cadence – carnet de séances

Application web (PWA) pour planifier, valider et analyser ses séances de sport : course, musculation, corde, activités libres. Les données restent dans le navigateur, sans compte ni serveur.
Lien : https://nathan-thiery.github.io/

## Fonctionnalités
- **Stats** : tableau de bord de la période (semaine, mois, trimestre, année, tout) avec régularité, série de semaines, ressenti, kilomètres, temps, dénivelé, charges et objectif repas/sommeil ; chaque vignette ouvre une mini-page de détail. Deux pastilles en haut indiquent si l'activité du jour est validée (d'office s'il n'y a rien ou un jour de repos) et les conditions du jour.
- **Courbes** : kilomètres et ressenti en courbes ; allure, charges par exercice (charge max, volume, 1RM estimé), volume et dénivelé en histogrammes. Une ligne pointillée rouge marque la date du jour.
- **Jour** : séances du jour, validation avec résultat (km, temps, dénivelé, exercices, quantité, ressenti, note) et conditions du jour (sommeil en heures, nombre de repas ; objectif ≥ 7 h et ≥ 3 repas).
- **Planifier** : activités personnalisées (les activités de distance ont une discipline : course à pied, vélo ou autre), séances uniques ou récurrentes (séries), activité intégrée « Jour de repos », modification d'une séance ou de toute une série.
- **Calendrier** : vue mois et année ; un jour de repos est barré d'une croix rouge, un point indique si l'objectif repas/sommeil est atteint.
- **PR** : records de distance (course à pied), D+ max et meilleures charges, calculés automatiquement. L'allure moyenne et les records ne portent que sur la course : le vélo compte seulement dans les km, le temps et le dénivelé.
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
├── domain/             calculs métier : period (périodes), stats (statistiques, séries), conditions (sommeil, repas, activité du jour)
└── ui/                 rendu HTML et actions, un fichier par zone d'écran
                        (layout, modal, stats, curves, charts, today, conditions, plan, calendar, records, settings…)
```

Règles de dépendance : `utils/` n'importe que `utils/` et `config.js` ; `storage.js` ne touche pas au DOM ; `ui/` passe par `state.js` et n'accède jamais au `localStorage`.

## Données
- Clé `cadence:data` : `{ "version": 2, "data": { v, activities, sessions, series } }`.
- Schéma : version 3 (enveloppe + discipline des activités). La version 2 est migrée automatiquement (`sport: 'run'` ajouté aux activités de distance). L'ancienne clé `cadence.v1` (version 1, sans enveloppe) est reprise automatiquement au premier chargement, puis supprimée une fois la nouvelle clé écrite.
- `activities` : `{ id, name, color, type, sport? }` avec `type` parmi `distance`, `perf`, `qty`, `other` (et `rest` pour l'activité intégrée `id: 'rest'`, créée automatiquement) ; `sport` (`run`, `bike`, `other`) pour les activités de distance.
- `sessions` : `{ id, date (AAAA-MM-JJ), actId, info, km, seriesId, done, result, … }` ; `result` dépend du type (km/temps/dénivelé, exercices, quantité) et contient ressenti et note.
- `series` : `{ id, days }` (jours 0 = lundi).
- `days` : `{ "AAAA-MM-JJ": { sleep, meals } }` (heures de sommeil, nombre de repas).
- Les identifiants, dates, couleurs et types sont validés au chargement et à l'import d'une sauvegarde.

## Conventions
- Code et commentaires en français, un commentaire de rôle en tête de chaque fichier, JSDoc sur les fonctions exportées.
- Commits au format Conventional Commits : type en anglais, description en français à l'impératif, sans point final (`refactor(ui): …`).
- Tout texte venant de l'utilisateur ou d'un fichier importé est échappé avant d'être inséré dans le HTML (`esc()`).
- Aucune clé de stockage sans préfixe `cadence`, jamais de `localStorage.clear()` (origine partagée avec d'autres applications).
