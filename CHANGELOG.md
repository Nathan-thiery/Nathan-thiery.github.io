# Changelog

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Entrées les plus récentes en haut.

## [Non publié]
### Modifié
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
