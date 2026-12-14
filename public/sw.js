// Service worker: avisos (push) y abrir la agenda al tocarlos. No cachea datos: la agenda siempre está al día.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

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
