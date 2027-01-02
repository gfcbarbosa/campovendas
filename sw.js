/* CampoVendas — funciona sem internet: guarda o app no aparelho */
const CACHE = "campovendas-4f2663e2f9";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
const PAGE = "./index.html";
/* só guarda resposta boa do próprio app: página de erro ou de login de Wi-Fi nunca substitui a cópia */
const good = (r) => r && r.ok && !r.redirected && r.type === "basic";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("campovendas-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = "./" + ((e.notification.data && e.notification.data.url) || "");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ("focus" in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow ? self.clients.openWindow(url) : null; }));
});
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") {                     // página: abre a cópia guardada na hora e confere a versão nova por trás
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(PAGE);
      const net = fetch(PAGE, { cache: "no-cache" }).then(async (r) => { if (good(r)) await c.put(PAGE, r.clone()); return r; });
      if (!hit) return net;
      e.waitUntil(net.catch(() => {}));
      return hit;
    }));
    return;
  }
  if (url.origin === location.origin || /(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com)$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (good(r) || (url.origin !== location.origin && (r.ok || r.type === "opaque"))) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })));
  }
});
