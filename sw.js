// Primero internet (siempre la versión nueva, sin copias viejas); si no hay señal, usa la copia guardada.
const CACHE = "calorias-ticas-v29";
const ARCHIVOS = ["./", "./index.html", "./manifest.json", "./icono-192.jpg", "./fuerza.js", "./musculacion.js", "./plan.js", "./extras.js", "./qrcode.js", "./mejoras2.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: "reload" }))))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
