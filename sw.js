/* Service worker : l'appli s'ouvre même sans réseau, et prend la nouvelle version dès qu'il y en a une.
   Réseau faible : on n'attend pas le réseau plus de 3 secondes, la copie gardée s'ouvre. */
const CACHE = "qdh-v24";
const SHELL = ["./", "index.html", "style.css", "animations.css", "animations.js", "app.js", "feuille.js", "installer.html", "fonts/manrope-latin-500-normal.woff2", "fonts/manrope-latin-700-normal.woff2", "fonts/manrope-latin-800-normal.woff2", "lib/jspdf-4.2.1.umd.min.js", "manifest.json", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
const ATTENTE = 3000; // ms

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("qdh-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // rien d'extérieur : l'appli n'utilise que ses propres fichiers
  // bibliothèque PDF (ne change jamais) : la copie gardée d'abord
  if (url.pathname.includes("/lib/")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); } return r; })));
    return;
  }
  // fichiers de l'appli : d'abord le réseau (pour avoir les mises à jour), sinon la copie gardée
  // « no-cache » : on demande toujours au site si le fichier a changé (sinon le téléphone ressort sa copie pendant 10 minutes)
  const net = fetch(req, { cache: "no-cache" }).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); }
    return r;
  });
  const copie = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("index.html") : undefined));
  e.respondWith(new Promise(ok => {
    let fini = false;
    const t = setTimeout(() => copie().then(r => { if (r && !fini) { fini = true; ok(r); } }), ATTENTE);
    // site en panne (erreur 5xx) : la copie gardée, comme sans réseau
    net.then(r => r.status >= 500 ? copie().then(c => c || r) : r).then(r => { if (!fini) { fini = true; clearTimeout(t); ok(r); } })
      .catch(() => copie().then(r => { if (!fini) { fini = true; clearTimeout(t); ok(r || Response.error()); } }));
  }));
});
