// Abendrot – Offline-Unterstützung. Bei jeder neuen Version VERSION erhöhen.
const VERSION = 'abendrot-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// iOS zeigt eine leere Seite, wenn eine Seite mit Weiterleitung aus dem Service Worker kommt – darum "säubern"
const clean = res => res.redirected ? res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers })) : res;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    // Seite: zuerst Netz, offline aus dem Cache – nie eine leere Antwort
    e.respondWith(
      fetch(req).then(clean).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html').then(hit => hit || caches.match('./')).then(hit => hit || new Response('<meta name="viewport" content="width=device-width"><body style="background:#211722;color:#f7e9e3;font:16px sans-serif;padding:60px 24px">Abendrot ist gerade offline und noch nicht gespeichert. Bitte mit Internet öffnen.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
    );
    return;
  }

  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (isFont) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
    })).catch(() => new Response('', { status: 504 })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || new Response('', { status: 504 }))));
});
