import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireFirebaseAuth } from "@/features/account/firebase-middleware";
import { recipeSchema } from "@/features/cooking/contracts";

const rewardInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("search"), eventId: z.string().uuid() }),
  z.object({ action: z.literal("explore"), recipe: recipeSchema }),
  z.object({ action: z.literal("save"), recipe: recipeSchema }),
]);
export const rewardCooking = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input: unknown) => rewardInput.parse(input))
  .handler(async ({ data, context }) => {
    const raw = process.env["FIREBASE_SERVICE_ACCOUNT_JSON"];
    if (!raw) throw new Error("Cooking rewards are not available yet.");
    const { recordReward } = await import("./rewards.server");
    return recordReward(raw, context.userId, data);
  });