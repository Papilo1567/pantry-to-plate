import { firebaseConfig, getFirebase } from "@/features/account/firebase";
const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] ?? "";

export type PushResult =
  | { status: "registered"; token: string }
  | { status: "not-configured" }
  | { status: "unsupported" }
  | { status: "open-in-new-tab" }
  | { status: "denied" };

// Call from a click handler: browsers require a user gesture for notification permission.
export async function enablePush(): Promise<PushResult> {
  if (
    !firebaseConfig.apiKey ||
    !firebaseConfig.projectId ||
    !firebaseConfig.appId ||
    !firebaseConfig.messagingSenderId ||
    !vapidKey
  ) {
    return { status: "not-configured" };
  }
  if (!("Notification" in window)) return { status: "unsupported" };

  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) return { status: "unsupported" };
  if (window.top !== window.self) return { status: "open-in-new-tab" };

  const permission =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };

  const query = new URLSearchParams(firebaseConfig).toString();
  const serviceWorkerRegistration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${query}`,
  );
  const { app } = await getFirebase();
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration });
  return token ? { status: "registered", token } : { status: "denied" };
}
