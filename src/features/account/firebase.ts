// Shared browser initializer: call only after hydration or from an event.
export const firebaseConfig = {
  apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] ?? "",
  projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] ?? "",
  appId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] ?? "",
  authDomain: `${import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] ?? ""}.firebaseapp.com`,
  messagingSenderId:
    (import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] ?? "").split(":")[1] ?? "",
};

export async function getFirebase() {
  const { getApps, initializeApp } = await import("firebase/app");
  const { getAuth } = await import("firebase/auth");
  const { getFirestore } = await import("firebase/firestore");
  const app =
    getApps().find((value) => value.name === "[DEFAULT]") ?? initializeApp(firebaseConfig);
  return { app, auth: getAuth(app), db: getFirestore(app) };
}
