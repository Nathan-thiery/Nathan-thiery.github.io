// Service worker : permet l'utilisation hors connexion.
// Réseau d'abord (pour recevoir les mises à jour), cache en secours.
const V = 'cadence-v12';
const SHELL = ['./', './index.html', './manifest.webmanifest', './css/base.css', './css/layout.css', './css/components.css', './js/main.js', './js/config.js', './js/domain/conditions.js', './js/domain/period.js', './js/domain/stats.js', './js/state.js', './js/storage.js', './js/ui/blocks.js', './js/ui/calendar.js', './js/ui/cards.js', './js/ui/charts.js', './js/ui/curves.js', './js/ui/details.js', './js/ui/conditions.js', './js/ui/dom.js', './js/ui/events.js', './js/ui/icons.js', './js/ui/layout.js', './js/ui/modal.js', './js/ui/plan.js', './js/ui/records.js', './js/ui/session.js', './js/ui/settings.js', './js/ui/stats.js', './js/ui/strava.js', './js/ui/svg.js', './js/ui/today.js', './js/utils/chart.js', './js/utils/date.js', './js/utils/format.js', './js/utils/parse.js', './js/utils/strava.js', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok && new URL(r.url).origin === location.origin) { const c = res.clone(); caches.open(V).then(ca => ca.put(r, c)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match('./index.html')))
  );
});
