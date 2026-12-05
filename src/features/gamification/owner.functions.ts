import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "@/features/account/firebase-middleware";

export const activateOwnerRank = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const { eligibleOwner } = await import("./owner-policy.server");
    if (!eligibleOwner(context.firebaseEmail, context.firebaseEmailVerified)) return { owner: false };
    const raw = process.env["FIREBASE_SERVICE_ACCOUNT_JSON"];
    if (!raw) throw new Error("Owner rank activation is unavailable.");
    const { activateVerifiedOwner } = await import("./owner.server");
    return activateVerifiedOwner(raw, context.userId, context.firebaseToken);
  });