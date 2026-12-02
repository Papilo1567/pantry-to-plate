import { z } from "zod";
import { firebaseConfig } from "./firebase";

export type FireValue = {
  stringValue?: string;
  integerValue?: string;
  booleanValue?: boolean;
  nullValue?: null;
};
export type FireDocument = { name: string; fields: Record<string, FireValue>; updateTime: string };
export function encodeFields(data: Record<string, string | number | boolean | null>) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value === null
        ? { nullValue: null }
        : typeof value === "string"
          ? { stringValue: value }
          : typeof value === "boolean"
            ? { booleanValue: value }
            : { integerValue: String(value) },
    ]),
  );
}
export function decodeFields(document: FireDocument) {
  return Object.fromEntries(
    Object.entries(document.fields).map(([key, value]) => [
      key,
      value.stringValue ??
        (value.integerValue !== undefined
          ? Number(value.integerValue)
          : (value.booleanValue ?? null)),
    ]),
  );
}
export async function firestoreRequest(
  token: string,
  path: string,
  method = "GET",
  body?: unknown,
) {
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents${path}`,
    {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    },
  );
  if (!response.ok) {
    // Do not log document bodies, access tokens or users' data.
    throw new Error(
      `Firebase storage request failed (${response.status}). Check Firestore setup and permissions.`,
    );
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const serviceAccountSchema = z.object({
  client_email: z.string().email(),
  private_key: z.string().min(50),
  project_id: z.string(),
});
export async function getFirestoreAdminToken(rawAccount: string) {
  const account = serviceAccountSchema.parse(JSON.parse(rawAccount));
  if (account.project_id !== firebaseConfig.projectId)
    throw new Error("The Firebase service account belongs to a different project.");
  const { SignJWT, importPKCS8 } = await import("jose");
  const key = await importPKCS8(account.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(account.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) throw new Error(`Firebase storage authorization failed (${response.status}).`);
  return z.object({ access_token: z.string() }).parse(await response.json()).access_token;
}
