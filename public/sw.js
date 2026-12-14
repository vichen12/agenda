// Service worker de la agenda:
// - App instalable y que abre sin conexión: guarda la última versión de cada pantalla que viste y la
//   muestra si no hay señal (siempre intenta primero la red, así la agenda está al día).
// - Los archivos de la app (_next/static, íconos) salen de la memoria: abren al instante.
// - Avisos (push) y abrir la agenda al tocarlos.
const VERSION = "agenda-v2";
const ESTATICOS = `${VERSION}-estaticos`;
const PANTALLAS = `${VERSION}-pantallas`;
const SIN_SENAL = `<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agenda</title>
<body style="font-family:system-ui,sans-serif;background:#fbfbfd;color:#11131f;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">
<div><p style="font-size:22px;font-weight:600;margin:0 0 8px">Sin conexión</p><p style="color:#68707f;margin:0 0 20px">Cuando vuelva la señal, la agenda se actualiza sola.</p>
<button onclick="location.reload()" style="height:44px;padding:0 20px;border-radius:16px;border:0;color:#fff;background:linear-gradient(135deg,#6d6df8,#4b4be8);font-size:15px">Probar de nuevo</button></div></body></html>`;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(ESTATICOS)
      .then((c) => c.addAll(["/manifest.webmanifest", "/icons/icono-192.png", "/icons/icono-512.png"]))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** La red, pero si tarda más de `ms` o no hay señal, lo guardado. */
async function redPrimero(req, ms) {
  const cache = await caches.open(PANTALLAS);
  const red = fetch(req).then((r) => {
    if (r.ok && !r.redirected) cache.put(req, r.clone());
    return r;
  });
  const guardado = await cache.match(req);
  if (!guardado) return red.catch(() => new Response(SIN_SENAL, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return Promise.race([red.catch(() => guardado), new Promise((ok) => setTimeout(() => ok(guardado), ms))]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Datos en vivo, entrar y salir: siempre a la red.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/login") || url.pathname.startsWith("/auth")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(
      caches.open(ESTATICOS).then((c) =>
        c.match(req).then(
          (g) =>
            g ||
            fetch(req).then((r) => {
              if (r.ok) c.put(req, r.clone());
              return r;
            }),
        ),
      ),
    );
    return;
  }

  // Pantallas: red primero; sin señal (o si tarda más de 4 s), lo último que viste.
  if (req.mode === "navigate") e.respondWith(redPrimero(req, 4000));
});

// Al salir de la cuenta se borra todo lo guardado en este dispositivo.
self.addEventListener("message", (e) => {
  if (e.data === "olvidar") e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))));
});

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: "Agenda", body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "Agenda", {
      body: d.body || "",
      tag: d.tag,
      icon: "/icons/icono-192.png",
      badge: "/icons/insignia-96.png",
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if (c.url.startsWith(self.location.origin)) {
          c.focus();
          return c.navigate(url);
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
