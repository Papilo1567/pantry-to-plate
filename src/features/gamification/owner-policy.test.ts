import { describe, expect, it } from "vitest";
import { eligibleOwner } from "./owner-policy.server";

describe("designated Owner identity", () => {
  it("authorizes the designated verified email", () => {
    expect(eligibleOwner("jesseolabode2011@gmail.com", true)).toBe(true);
  });
  it("never authorizes an unverified email", () => {
    expect(eligibleOwner("jesseolabode2011@gmail.com", false)).toBe(false);
  });
  it("never authorizes another verified account", () => {
    expect(eligibleOwner("other@gmail.com", true)).toBe(false);
    expect(eligibleOwner("jesseolabode2011@gmail.com.attacker.example", true)).toBe(false);
  });
});