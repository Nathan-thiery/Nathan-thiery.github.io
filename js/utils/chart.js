// utils/chart.js — calcul d’échelles pour les graphiques en courbes.
import { pad } from './format.js';

function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw - 1e-9) || 10 * p; }

/**
 * Échelle verticale lisible d'un graphique.
 *
 * @param {number[]} vals - Valeurs.
 * @param {boolean} zero - Force le zéro comme minimum.
 * @param {[number, number]} fixed - Bornes imposées.
 * @returns {{min: number, max: number, step: number}} Bornes et pas.
 */
export function yScale(vals, zero, fixed) {
  if (fixed) return { min: fixed[0], max: fixed[1], step: 1 };
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (zero) { lo = 0; if (hi <= 0) return { min: 0, max: 4, step: 1 }; }
  else { const pad = (hi - lo) * .15 || Math.max(1, Math.abs(hi) * .1); lo -= pad; hi += pad; }
  const step = niceStep((hi - lo) / 4), min = zero ? 0 : Math.floor(lo / step) * step;
  return { min, max: Math.ceil(hi / step - 1e-9) * step, step };
}
