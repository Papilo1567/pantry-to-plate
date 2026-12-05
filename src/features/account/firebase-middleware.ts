import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { firebaseConfig, getFirebase } from "./firebase";

export const attachFirebaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { auth } = await getFirebase();
    await auth.authStateReady();
    const token = await auth.currentUser?.getIdToken();
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  },
);

export const requireFirebaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const authorization = getRequestHeader("Authorization");
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token || !firebaseConfig.projectId) throw new Error("Please sign in to continue.");
    const { createRemoteJWKSet, jwtVerify } = await import("jose");
    const keySet = createRemoteJWKSet(
      new URL(
        "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
      ),
    );
    const { payload } = await jwtVerify(token, keySet, {
      issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
      audience: firebaseConfig.projectId,
      algorithms: ["RS256"],
    });
    if (!payload.sub || payload.sub.length > 128)
      throw new Error("Invalid account. Please sign in again.");
    return next({ context: {
      userId: payload.sub,
      firebaseToken: token,
      firebaseEmail: typeof payload['email'] === "string" ? payload['email'] : "",
      firebaseEmailVerified: payload['email_verified'] === true,
    } });
  },
);
