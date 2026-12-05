// This allowlist is server-only. Profile fields never authorize role assignment.
const OWNER_EMAIL = "jesseolabode2011@gmail.com";

export function eligibleOwner(email: string, verified: boolean) {
  return verified && email.trim().toLowerCase() === OWNER_EMAIL;
}