import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function resolveDarkMode(preference: string | null, systemDark: boolean): boolean {
  return preference === "dark" || (preference !== "light" && systemDark);
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      let preference: string | null = null;
      try { preference = localStorage.getItem("pantry-to-plate-theme"); } catch { /* Storage is optional. */ }
      const next = resolveDarkMode(preference, media.matches);
      document.documentElement.classList.toggle("dark", next);
      setDark(next);
    };
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return <Button
    variant="ghost"
    size="icon"
    className="shrink-0"
    aria-label="Dark Mode"
    aria-pressed={dark}
    title={dark ? "Switch to light mode" : "Switch to dark mode"}
    onClick={() => {
      const next = !dark;
      setDark(next);
      document.documentElement.classList.toggle("dark", next);
      try { localStorage.setItem("pantry-to-plate-theme", next ? "dark" : "light"); } catch { /* Keep the toggle usable. */ }
    }}
  >{dark ? <Sun /> : <Moon />}</Button>;
}