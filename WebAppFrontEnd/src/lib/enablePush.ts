function urlBase64ToUint8Array(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw =
    typeof window !== "undefined"
      ? atob(b64)
      : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const DEVICE_KEY = "pushDeviceId";

function getDeviceId() {
  const v = localStorage.getItem(DEVICE_KEY);
  if (v) return v;
  const id = crypto.randomUUID();
  localStorage.setItem(DEVICE_KEY, id);
  return id;
}

export async function enablePush(vapidPublicKey: string) {
  if (!vapidPublicKey) throw new Error("Missing VAPID public key");
  if (typeof window === "undefined") return; // SSR guard
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    console.error("Push API not supported");
    throw new Error("Push API not supported");
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }));

  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      deviceId: getDeviceId(),
      subscription: sub,
      userAgent: navigator.userAgent,
    }),
  });

  return sub;
}
