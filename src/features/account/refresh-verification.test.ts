import { expect, it, vi } from "vitest";
import { refreshVerification } from "./refresh-verification";

it("refreshes the verified account and its server token before reporting verification", async () => {
  const calls: string[] = [];
  const user = { emailVerified: false, reload: vi.fn(async () => { calls.push("reload"); user.emailVerified = true; }), getIdToken: vi.fn(async (force?: boolean) => { calls.push("token"); expect(force).toBe(true); return "test-token"; }) };
  expect(await refreshVerification(user)).toBe(true);
  expect(calls).toEqual(["reload", "token"]);
});
it("keeps unverified accounts unverified", async () => {
  expect(await refreshVerification({ emailVerified: false, reload: async () => {}, getIdToken: async () => "test-token" })).toBe(false);
});