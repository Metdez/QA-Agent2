self.addEventListener("push", function (event) {
  if (event.data) {
    const data = event.data.json();
    const title = data.title || "Push Notification";
    const options = {
      body: data.body || "",
      icon: data.icon || "/images/EnlayeLogoPWA.svg",
      data,
    };
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification?.data?.linkUrl || "/";
  event.waitUntil(clients.openWindow(url));
});
