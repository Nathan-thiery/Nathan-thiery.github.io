// config.js — constantes de l’application (aucune logique, aucun import).

// ---------- Données ----------
export const APP_PREFIX = 'cadence';
export const SCHEMA_VERSION = 3;          // 1 = ancien format sans enveloppe (« cadence.v1 »), 2 = enveloppe, 3 = discipline des activités
export const LEGACY_KEY = 'cadence.v1';
// ---------- Constantes ----------
export const REST_ID = 'rest';                 // activité intégrée « Jour de repos »
export const REST_COLOR = '#7C8CF8';
export const GOAL = { sleep: 7, meals: 3 };   // objectif quotidien : sommeil (h) et repas
export const SPORTS = { run: 'Course à pied', bike: 'Vélo', other: 'Autre' };
export const TYPES = { distance: 'Km / distance', perf: 'Perf / exos', qty: 'Quantité', other: 'Autre' };
export const TYPE_LABELS = { ...TYPES, rest: 'Repos' };
export const TYPE_HELP = { distance: 'Km, temps réalisé, dénivelé + et − à la validation', perf: 'Exercices : nom, séries, répétitions et charge (kg)', qty: 'Un nombre entier positif (ex. 150 sauts à la corde)', other: 'Notes libres à la validation' };
export const PR_DIST = [5, 10, 20, 30, 40];
export const FEEL = [['😫', 'Très dur'], ['😕', 'Difficile'], ['😐', 'Correct'], ['🙂', 'Bien'], ['😄', 'Excellent']];
export const ST = { done: 'Réalisée', missed: 'Non réalisée', todo: 'À faire' };
export const PAL = ['#FF3B30', '#FF8A00', '#FFD400', '#00C853', '#00A99D', '#0091FF', '#3D5AFE', '#8E44FF', '#E91E8C', '#FF6F91', '#8D6E63', '#607D8B'];
// ---------- État de l’interface ----------
export const PAGES = { stats: 'Stats', curves: 'Courbes', today: 'Jour', plan: 'Planifier', calendar: 'Calendrier', pr: 'PR' };
export const DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export const DOWL = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const EXM = { max: 'Charge max', vol: 'Volume', rm: '1RM estimé' };
