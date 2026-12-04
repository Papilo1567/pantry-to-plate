import { z } from "zod";

export const MAX_LEVEL = 100;
export const XP_PER_LEVEL = 100;
export const statsSchema = z.object({
  xp: z.number().int().nonnegative().default(0),
  searches: z.number().int().nonnegative().default(0),
  dishes: z.number().int().nonnegative().default(0),
});
export type Stats = z.infer<typeof statsSchema>;
export const emptyStats: Stats = { xp: 0, searches: 0, dishes: 0 };
export function metrics(stats: Stats, owner = false) {
  const xp = owner ? Math.max(stats.xp, (MAX_LEVEL - 1) * XP_PER_LEVEL) : stats.xp;
  const level = owner ? MAX_LEVEL : Math.min(MAX_LEVEL, 1 + Math.floor(xp / XP_PER_LEVEL));
  return { xp, level, progress: level === MAX_LEVEL ? 100 : xp % XP_PER_LEVEL,
    remaining: level === MAX_LEVEL ? 0 : XP_PER_LEVEL - xp % XP_PER_LEVEL,
    badges: { firstSearch: owner || stats.searches >= 1, rookie: owner || stats.dishes >= 3, master: owner || level >= 5 } };
}
export function applyReward(stats: Stats, action: "search" | "save", duplicate: boolean) {
  if (duplicate) return stats;
  return { xp: stats.xp + (action === "save" ? 20 : 5), searches: stats.searches + (action === "search" ? 1 : 0), dishes: stats.dishes + (action === "save" ? 1 : 0) };
}