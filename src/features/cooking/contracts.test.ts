import { describe, expect, it } from "vitest";
import { calorieEstimate, isSchedulableDeadline, mealPhotoInput, savedTimer, cookingInput, remainingSeconds, safeRecipeUrl } from "./contracts";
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
  it("accepts a meal photo for calorie estimation but rejects a remote image URL", () => {
    expect(mealPhotoInput.safeParse({ image: "data:image/jpeg;base64,YWJj", notes: "1 cup rice" }).success).toBe(true);
    expect(mealPhotoInput.safeParse({ image: "https://example.com/meal.jpg", notes: "" }).success).toBe(false);
  });
  it("requires calorie estimates to have an ordered range", () => {
    const value = { isMeal: true, title: "Rice", low: 200, high: 300, items: [{ name: "Rice", portion: "1 cup", low: 200, high: 300 }], assumptions: [], advice: "" };
    expect(calorieEstimate.parse(value).high).toBe(300);
    expect(calorieEstimate.safeParse({ ...value, high: 100 }).success).toBe(false);
  });
  it("does not report calories for a photo without an identifiable meal", () => {
    expect(calorieEstimate.safeParse({ isMeal: false, title: "No meal", low: 200, high: 300, items: [], assumptions: [], advice: "" }).success).toBe(false);
  });
  it("restores a running timer from its deadline after leaving the app", () => {
    const timer = savedTimer.parse({ minutes: 10, seconds: 600, deadline: 600000, finished: false });
    expect(remainingSeconds(timer.deadline ?? 0, 590000)).toBe(10);
    expect(remainingSeconds(timer.deadline ?? 0, 650000)).toBe(0);
  });
  it("only schedules future push alerts within the timer limit", () => {
    const now = 1000000;
    expect(isSchedulableDeadline(now + 180 * 60 * 1000, now)).toBe(true);
    expect(isSchedulableDeadline(now + 180 * 60 * 1000 + 1, now)).toBe(false);
    expect(isSchedulableDeadline(now, now)).toBe(false);
    expect(isSchedulableDeadline(now - 1, now)).toBe(false);
    expect(isSchedulableDeadline(now + 181 * 60 * 1000, now)).toBe(false);
  });
});
