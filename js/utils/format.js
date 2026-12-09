// utils/format.js — formatage et petites fonctions pures (texte, nombres, durées, couleurs).

export const pad = n => String(n).padStart(2, '0');

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export const nf = n => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export const fmtClock = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };

export const fmtDur = t => { t = Math.round(t / 60); const h = Math.floor(t / 60), m = t % 60; return h ? `${h} h ${pad(m)}` : `${m} min`; };

export const fmtPace = (km, t) => { if (!km || !t) return ''; const p = Math.round(t / km); return `${Math.floor(p / 60)}:${pad(p % 60)}`; };

export function ink(hex) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#10131a' : '#ffffff'; }
