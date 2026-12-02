import { z } from "zod";
import { cookingOutput, calorieEstimate } from "@/features/cooking/contracts";

export const profileSchema = z.object({ displayName: z.string().trim().max(80).default("") });
export const settingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).default("system"),
});
export const progressSchema = z.object({
  mode: z.enum(["recipes", "timing", "calories"]),
  ingredients: z.array(z.string().max(80)).max(40),
  equipment: z.array(z.string().max(80)).max(30),
  dish: z.string().max(500),
  preferences: z.string().max(500),
  result: cookingOutput.nullable(),
});
export const mealProgressSchema = z.object({
  notes: z.string().max(500),
  result: calorieEstimate.nullable(),
});

export function ownedBy(data: { userId?: string }, userId: string): boolean {
  return data.userId === userId;
}
