import { describe, expect, it } from "vitest";
import { cookingInput, remainingSeconds, safeRecipeUrl } from "./contracts";
describe("Cooking inputs", () => {
  it("accepts ingredients and kitchen equipment including a knife", () => {
    const input = cookingInput.parse({
      mode: "recipes",
      ingredients: ["tomatoes"],
      equipment: ["Knife"],
      dish: "",
      preferences: "",
    });
    expect(input.equipment).toEqual(["Knife"]);
  });
  it("rejects recipe discovery without ingredients", () => {
    expect(
      cookingInput.safeParse({
        mode: "recipes",
        ingredients: [],
        equipment: [],
        dish: "",
        preferences: "",
      }).success,
    ).toBe(false);
  });
  it("requires a dish for cooking-time help", () => {
    expect(
      cookingInput.safeParse({
        mode: "timing",
        ingredients: [],
        equipment: [],
        dish: "",
        preferences: "",
      }).success,
    ).toBe(false);
  });
  it("calculates elapsed timer time without drifting and stops at zero", () => {
    expect(remainingSeconds(60000, 15000)).toBe(45);
    expect(remainingSeconds(60000, 70000)).toBe(0);
  });
  it("rejects unsafe recipe links", () => {
    expect(safeRecipeUrl("javascript:alert(1)")).toBeNull();
    expect(safeRecipeUrl("https://www.bbcgoodfood.com/recipes")).toBe(
      "https://www.bbcgoodfood.com/recipes",
    );
  });
});
