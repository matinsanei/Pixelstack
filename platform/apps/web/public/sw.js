/* Artemify push service worker (P0-2b). Plain JS, no build step.
 * Payloads are { title, body, url } posted by custom-api on comment-reply,
 * DM and follow events. Clicking focuses an open tab or opens the URL. */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Artemify";
  const options = {
    body: data.body || "",
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: data.url || "/",
    renotify: false,
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const windows = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const win of windows) {
        if ("focus" in win) {
          try {
            if ("navigate" in win && typeof win.navigate === "function") {
              await win.navigate(url);
            }
          } catch {
            /* cross-origin tab — just focus */
          }
          return win.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })(),
  );
});
