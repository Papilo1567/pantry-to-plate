import { describe, expect, it } from "vitest";
import { applyReward, emptyStats, metrics } from "./contracts";

describe("cooking XP rules", () => {
  it("awards 5 XP for a search or exploration", () => expect(applyReward(emptyStats, "search", false)).toEqual({ xp: 5, searches: 1, dishes: 0 }));
  it("awards 20 XP and one dish for a new saved dish", () => expect(applyReward(emptyStats, "save", false)).toEqual({ xp: 20, searches: 0, dishes: 1 }));
  it("does not reward repeated saves", () => expect(applyReward({ xp: 20, searches: 0, dishes: 1 }, "save", true)).toEqual({ xp: 20, searches: 0, dishes: 1 }));
  it("starts at level 1 and levels up every 100 XP", () => { expect(metrics(emptyStats).level).toBe(1); expect(metrics({ ...emptyStats, xp: 99 }).level).toBe(1); expect(metrics({ ...emptyStats, xp: 100 }).level).toBe(2); });
  it("unlocks First Search after one search", () => { expect(metrics(emptyStats).badges.firstSearch).toBe(false); expect(metrics({ ...emptyStats, searches: 1 }).badges.firstSearch).toBe(true); });
  it("unlocks Kitchen Rookie at three saved dishes", () => { expect(metrics({ ...emptyStats, dishes: 2 }).badges.rookie).toBe(false); expect(metrics({ ...emptyStats, dishes: 3 }).badges.rookie).toBe(true); });
  it("unlocks Flavor Master at level five", () => { expect(metrics({ ...emptyStats, xp: 399 }).badges.master).toBe(false); expect(metrics({ ...emptyStats, xp: 400 }).badges.master).toBe(true); });
  it("grants trusted Owners maximum level and every badge", () => { expect(metrics(emptyStats, true)).toMatchObject({ level: 100, xp: 9900, progress: 100, badges: { firstSearch: true, rookie: true, master: true } }); });
  it("caps level without discarding earned XP", () => expect(metrics({ ...emptyStats, xp: 20000 })).toMatchObject({ level: 100, xp: 20000 }));
});