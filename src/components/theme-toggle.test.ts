import { describe, expect, it } from "vitest";
import { resolveDarkMode } from "./theme-toggle";

describe("theme preference", () => {
  it("uses the system theme when there is no saved choice", () => {
    expect(resolveDarkMode(null, true)).toBe(true);
    expect(resolveDarkMode(null, false)).toBe(false);
  });
  it("preserves an explicit choice over the system theme", () => {
    expect(resolveDarkMode("dark", false)).toBe(true);
    expect(resolveDarkMode("light", true)).toBe(false);
  });
});