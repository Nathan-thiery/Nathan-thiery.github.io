// main.js — point d'entrée : branche les événements puis affiche la première page.
import { bindEvents } from './ui/events.js';
import { startApp } from './ui/layout.js';

bindEvents();
startApp();
