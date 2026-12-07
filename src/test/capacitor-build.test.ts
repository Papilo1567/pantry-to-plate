import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildOptions } from "../../config/build-options";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("Capacitor production configuration", () => {
  it("disables serverless deployment and generates only the shared root SPA shell", () => {
    const options = buildOptions({ command: "build", mode: "capacitor" });
    expect(options.nitro).toBe(false);
    expect(options.vite?.build?.outDir).toBe(".output/capacitor-build");
    expect(options.tanstackStart?.['spa']).toEqual({
      enabled: true, maskPath: "/", prerender: { outputPath: "/index" },
    });
    expect(options.tanstackStart?.['pages']).toEqual([]);
    expect(options.tanstackStart?.['prerender']).toEqual({ autoStaticPathsDiscovery: false, crawlLinks: false });
  });

  it("preserves hosted builds and local development", () => {
    for (const env of [{ command: "build", mode: "production" }, { command: "serve", mode: "capacitor" }] as const) {
      const options = buildOptions(env);
      expect(options.nitro).toBeUndefined();
      expect(options.tanstackStart?.['spa']).toBeUndefined();
      expect(options.tanstackStart?.['server']).toEqual({ entry: "server" });
    }
  });

  it("packages a root index.html without server files and removes stale output", async () => {
    // The build helper is a Node-only local packaging script, not application code.
    const { packageCapacitor } = await import(/* @vite-ignore */ "../../scripts/package-capacitor.mjs");
    const root = await mkdtemp(join(tmpdir(), "capacitor-package-"));
    roots.push(root);
    const staging = join(root, ".output/capacitor-build");
    await mkdir(join(staging, "client/assets"), { recursive: true });
    await mkdir(join(staging, "server"), { recursive: true });
    await mkdir(join(root, "dist"));
    await writeFile(join(root, "dist/stale.txt"), "old");
    await writeFile(join(staging, "server/server.js"), "server-only");
    const html = '<!doctype html><script type="module" src="/assets/app.js"></script>';
    await writeFile(join(staging, "client/index.html"), html);
    await writeFile(join(staging, "client/assets/app.js"), "client");
    await packageCapacitor(root);
    expect(await readFile(join(root, "dist/index.html"), "utf8")).toBe(html);
    expect(await readdir(join(root, "dist"))).toEqual(["assets", "index.html"]);
    await expect(readdir(staging)).rejects.toMatchObject({ code: "ENOENT" });
  });
});