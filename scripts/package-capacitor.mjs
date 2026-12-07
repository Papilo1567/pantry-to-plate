import { cp, readFile, rm, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export async function packageCapacitor(root = process.cwd()) {
  const staging = resolve(root, ".output/capacitor-build");
  const client = resolve(staging, "client");
  const output = resolve(root, "dist");
  // Fail before deleting a previous working package if shell generation failed.
  const entry = resolve(client, "index.html");
  if (!(await stat(entry)).isFile()) throw new Error("Static build did not generate index.html");
  const html = await readFile(entry, "utf8");
  if (!/<script\b[^>]*\bsrc\s*=/.test(html)) {
    throw new Error("Static index.html is missing its client script");
  }
  await rm(output, { recursive: true, force: true });
  await cp(client, output, { recursive: true });
  await rm(staging, { recursive: true, force: true });
  console.log("Capacitor web assets ready: dist/index.html (webDir: dist)");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await packageCapacitor();
}