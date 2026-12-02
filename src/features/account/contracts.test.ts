import { describe, expect, it } from "vitest";
import { ownedBy, profileSchema, settingsSchema, progressSchema } from "./contracts";

describe("Firebase account data", () => {
  it("only recognizes documents owned by the signed-in account", () => {
    expect(ownedBy({ userId: "account-a" }, "account-a")).toBe(true);
    expect(ownedBy({ userId: "account-b" }, "account-a")).toBe(false);
    expect(ownedBy({}, "account-a")).toBe(false);
  });
  it("retains profile and theme values across serialization", () => {
    expect(profileSchema.parse(JSON.parse(JSON.stringify({ displayName: "Jesse" })))).toEqual({
      displayName: "Jesse",
    });
    expect(settingsSchema.parse({ theme: "dark" }).theme).toBe("dark");
  });
  it("retains ingredient and equipment progress for another device", () => {
    const progress = {
      mode: "recipes",
      ingredients: ["Rice", "Eggs"],
      equipment: ["Knife", "Stove"],
      dish: "",
      preferences: "Vegetarian",
      result: null,
    };
    expect(progressSchema.parse(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
  });
});
