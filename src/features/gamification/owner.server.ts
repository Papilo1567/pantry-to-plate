import { firebaseConfig } from "@/features/account/firebase";
import { encodeFields, firestoreRequest, getFirestoreAdminToken } from "@/features/account/firestore.server";
import { eligibleOwner } from "./owner-policy.server";

export async function activateVerifiedOwner(raw: string, userId: string, idToken: string) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }),
  });
  if (!response.ok) throw new Error("Please sign in again to activate your Owner rank.");
  const result = await response.json() as { users?: Array<{ localId: string; email?: string; emailVerified?: boolean; disabled?: boolean }> };
  const user = result.users?.find(account => account.localId === userId);
  if (!user || user.disabled || !eligibleOwner(user.email ?? "", user.emailVerified === true)) return { owner: false };
  const admin = await getFirestoreAdminToken(raw);
  await firestoreRequest(admin, `/roles/${encodeURIComponent(userId)}`, "PATCH", { fields: encodeFields({ role: "owner" }) });
  return { owner: true };
}