import { firebaseConfig } from "@/features/account/firebase";
import { decodeFields, encodeFields, getFirestoreAdminToken, type FireDocument } from "@/features/account/firestore.server";
import type { Recipe } from "@/features/cooking/contracts";
import { applyReward, emptyStats, metrics, statsSchema } from "./contracts";

export async function recordReward(raw: string, uid: string, input: { action: "search"; eventId: string } | { action: "save" | "explore"; recipe: Recipe }) {
  const token = await getFirestoreAdminToken(raw);
  const root = `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  const base = `https://firestore.googleapis.com/v1/${root}`;
  const request = async (suffix: string, body: unknown) => fetch(`${base}${suffix}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const identity = input.action === "search" ? input.eventId : `${input.recipe.title.trim().toLowerCase()}|${input.recipe.url.trim()}`;
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity)))].map(n => n.toString(16).padStart(2, "0")).join("");
  const statsPath = `${root}/users/${uid}/gamification/stats`;
  const eventPath = `${root}/users/${uid}/reward_events/${input.action}-${hash}`;
  const rolePath = `${root}/roles/${uid}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const start = await request(":beginTransaction", { options: { readWrite: {} } });
    if (!start.ok) throw new Error("Your cooking rewards could not be saved.");
    const { transaction } = await start.json() as { transaction: string };
    const read = await request(":batchGet", { documents: [statsPath, eventPath, rolePath], transaction });
    if (!read.ok) throw new Error("Your cooking stats could not be opened.");
    const rows = await read.json() as Array<{ found?: FireDocument; missing?: string }>;
    const found = (name: string) => rows.find(row => row.found?.name === name)?.found;
    const statsDoc = found(statsPath);
    const before = statsDoc ? statsSchema.parse(decodeFields(statsDoc)) : emptyStats;
    const role = found(rolePath);
    const owner = role ? decodeFields(role)["role"] === "owner" : false;
    const duplicate = Boolean(found(eventPath));
    const after = applyReward(before, input.action === "save" ? "save" : "search", duplicate);
    const writes = duplicate ? [] : [
      { update: { name: statsPath, fields: encodeFields(after) } },
      { update: { name: eventPath, fields: encodeFields({ action: input.action, awardedAt: Date.now() }) } },
      ...(input.action === "save" ? [{ update: { name: `${root}/users/${uid}/dishes/${hash}`, fields: encodeFields({ title: input.recipe.title, recipe: JSON.stringify(input.recipe), savedAt: Date.now() }) } }] : []),
    ];
    const commit = await request(":commit", { transaction, writes });
    if (commit.status === 409) continue;
    if (!commit.ok) throw new Error("Your reward could not be saved. Please try again.");
    return { stats: after, awarded: duplicate ? 0 : input.action === "save" ? 20 : 5, levelUp: metrics(after, owner).level > metrics(before, owner).level, level: metrics(after, owner).level };
  }
  throw new Error("Your stats are updating on another device. Please try again.");
}