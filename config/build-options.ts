import type { ConfigEnv } from "vite";
import type { LovableViteTanstackOptions } from "@lovable.dev/vite-tanstack-config";

export function buildOptions({ command, mode }: ConfigEnv): LovableViteTanstackOptions {
  if (command === "build" && mode === "capacitor") {
    return {
      nitro: false,
      vite: { build: { outDir: ".output/capacitor-build" } },
      tanstackStart: {
        server: { entry: "server" },
        // Render only the shared shell, never a visitor's account or profile.
        spa: { enabled: true, maskPath: "/", prerender: { outputPath: "/index" } },
        pages: [],
        prerender: { autoStaticPathsDiscovery: false, crawlLinks: false },
      },
    };
  }

  // Development and hosted deployments retain the existing server capabilities.
  return { tanstackStart: { server: { entry: "server" } } };
}