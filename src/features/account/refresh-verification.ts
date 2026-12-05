import type { User } from "firebase/auth";

export async function refreshVerification(user: Pick<User, "reload" | "getIdToken" | "emailVerified">) {
  await user.reload();
  await user.getIdToken(true);
  return user.emailVerified;
}