# Changelog

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Entrées les plus récentes en haut.

## [Non publié]
### Ajouté
- Ligne pointillée rouge « aujourd'hui » sur les graphiques dont la période contient la date du jour.
- Discipline des activités de distance (course à pied, vélo, autre) ; l'allure moyenne et les records ne portent plus que sur la course à pied, le vélo ne compte que dans les km, le temps et le dénivelé.
- Histogrammes pour l'allure, les charges (charge max, volume, 1RM), le volume soulevé et le dénivelé dans la page Courbes.
- Activité intégrée « Jour de repos » : validée d'office, exclue des statistiques, barrée d'une croix rouge dans le calendrier et d'une couleur propre dans la grille de régularité.
- Pastille « activité du jour » sur la page Stats (validée d'office s'il n'y a rien de prévu ou un jour de repos).
- Conditions quotidiennes (sommeil, repas ; objectif ≥ 7 h et ≥ 3 repas) : saisie sur Stats, Jour et dans la fenêtre d'un jour, anneau d'objectif sur Stats, points dans la grille de régularité et le calendrier.
### Modifié
- Schéma des données en v3 : champ `sport` des activités de distance (migration automatique depuis la v2), champ `days` des conditions quotidiennes.
### Corrigé
- Un clic sur un graphique de la page Courbes n'ouvrait plus la fenêtre du jour (régression de la restructuration).
### Modifié (restructuration)
- Restructuration en modules ES : `index.html` ne contient plus que le squelette ; CSS dans `css/`, JavaScript dans `js/` (`config`, `state`, `storage`, `utils/`, `domain/`, `ui/`). Aucun changement de comportement.
- Icônes déplacées dans `assets/icons/`.
- Données stockées sous la clé `cadence:data` avec numéro de version (schéma 2). L'ancienne clé `cadence.v1` est migrée automatiquement puis supprimée ; revenir à une version antérieure de l'application affichera des données vides.
- Service worker : tous les fichiers de l'application sont mis en cache (`cadence-v11`).
### Ajouté
- `.nojekyll`, README et CHANGELOG ; JSDoc sur les fonctions exportées.
### Sécurité
- Identifiants, dates, couleurs et types sont validés au chargement et à l'import d'une sauvegarde (éléments invalides ignorés ou remplacés), car ils sont insérés dans des attributs HTML.
### Supprimé
- `LISEZ-MOI.txt`, remplacé par le README.

## Avant la restructuration
- Refonte visuelle « verre sombre » : page Stats statique, page Courbes, mini-pages de détail sur les vignettes, navigation entre pages.
