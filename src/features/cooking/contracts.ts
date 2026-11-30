import { z } from "zod";

export const cookingInput = z
  .object({
    mode: z.enum(["recipes", "timing"]),
    ingredients: z.array(z.string().trim().min(1).max(80)).max(40),
    equipment: z.array(z.string().trim().min(1).max(80)).max(30),
    dish: z.string().trim().max(500),
    preferences: z.string().trim().max(500),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "recipes" && value.ingredients.length === 0)
      ctx.addIssue({ code: "custom", message: "Add at least one ingredient." });
    if (value.mode === "timing" && !value.dish)
      ctx.addIssue({ code: "custom", message: "Enter the dish you are cooking." });
  });
export const recipeSchema = z.object({
  title: z.string(),
  description: z.string(),
  minutes: z.number().positive(),
  ingredients: z.array(z.string()),
  equipment: z.array(z.string()),
  missing: z.array(z.string()),
  steps: z.array(z.string()),
  source: z.string(),
  url: z.string(),
});
export const cookingOutput = z.object({
  recipes: z.array(recipeSchema),
  timing: z.object({
    title: z.string(),
    minutes: z.number().nonnegative(),
    advice: z.string(),
    safety: z.string(),
    steps: z.array(z.string()),
  }),
});
export type Recipe = z.infer<typeof recipeSchema>;
export type CookingResult = z.infer<typeof cookingOutput>;
export function remainingSeconds(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
export function safeRecipeUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

export const mealPhotoInput = z.object({
  image: z.string().max(4_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, "Choose a valid meal photo."),
  notes: z.string().trim().max(500),
});
export const calorieEstimate = z.object({
  isMeal: z.boolean(),
  title: z.string(),
  low: z.number().int().nonnegative(),
  high: z.number().int().nonnegative(),
  items: z.array(z.object({ name: z.string(), portion: z.string(), low: z.number().int().nonnegative(), high: z.number().int().nonnegative() }).refine(item => item.high >= item.low)),
  assumptions: z.array(z.string()),
  advice: z.string(),
}).refine(value => value.high >= value.low && (value.isMeal || (value.low === 0 && value.high === 0 && value.items.length === 0)), "Invalid calorie range.");
export type CalorieEstimate = z.infer<typeof calorieEstimate>;

export const savedTimer = z.object({
  minutes: z.number().min(1).max(180),
  seconds: z.number().int().min(0).max(10800),
  deadline: z.number().finite().nonnegative().nullable(),
  finished: z.boolean(),
});

export function isSchedulableDeadline(deadline: number, now: number) {
  const maximumWindow = (180 * 60 + 60) * 1000;
  return Number.isInteger(deadline) && deadline > now && deadline <= now + maximumWindow;
}
