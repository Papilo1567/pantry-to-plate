import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireFirebaseAuth } from "@/features/account/firebase-middleware";
import { ownedBy } from "@/features/account/contracts";
import { isSchedulableDeadline } from "./contracts";

const subscriptionInput = z.object({ token: z.string().trim().min(20).max(4096) });
const subscriptionIdInput = z.object({ subscriptionId: z.string().uuid() });
const alertIdInput = z.object({ alertId: z.string().uuid() });
const scheduleInput = subscriptionIdInput.extend({
  deadline: z.number().int().positive(),
  minutes: z.number().int().min(1).max(180),
});
const alertData = z.object({ userId: z.string(), subscriptionId: z.string(), status: z.string() });

export const registerPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input) => subscriptionInput.parse(input))
  .handler(async ({ data, context }) => {
    try {
      const { firestoreRequest, encodeFields } =
        await import("@/features/account/firestore.server");
      const subscriptionId = crypto.randomUUID();
      await firestoreRequest(
        context.firebaseToken,
        `/users/${context.userId}/devices/${subscriptionId}`,
        "PATCH",
        { fields: encodeFields({ token: data.token }) },
      );
      return { ok: true as const, subscriptionId };
    } catch {
      return {
        ok: false as const,
        error: "This device could not be saved. Check Firebase storage setup.",
      };
    }
  });

export const schedulePushTimer = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input) => scheduleInput.parse(input))
  .handler(async ({ data, context }) => {
    if (!isSchedulableDeadline(data.deadline, Date.now()))
      return {
        ok: false as const,
        error: "This timer deadline is no longer valid. Start the timer again.",
      };
    try {
      const { firestoreRequest, encodeFields, decodeFields } =
        await import("@/features/account/firestore.server");
      const device = await firestoreRequest(
        context.firebaseToken,
        `/users/${context.userId}/devices/${data.subscriptionId}`,
      );
      const token = z.string().min(20).max(4096).parse(decodeFields(device)["token"]);
      const alerts = await firestoreRequest(context.firebaseToken, ":runQuery", "POST", {
        structuredQuery: {
          from: [{ collectionId: "timerAlerts" }],
          where: {
            compositeFilter: {
              op: "AND",
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: "userId" },
                    op: "EQUAL",
                    value: { stringValue: context.userId },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: "subscriptionId" },
                    op: "EQUAL",
                    value: { stringValue: data.subscriptionId },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: "status" },
                    op: "EQUAL",
                    value: { stringValue: "pending" },
                  },
                },
              ],
            },
          },
          limit: 30,
        },
      });
      for (const row of alerts) {
        if (!row.document) continue;
        const previous = alertData.parse(decodeFields(row.document));
        if (!ownedBy(previous, context.userId)) throw new Error("Not your alert");
        const id = z.string().uuid().parse(row.document.name.split("/").at(-1));
        await firestoreRequest(
          context.firebaseToken,
          `/timerAlerts/${id}?updateMask.fieldPaths=status`,
          "PATCH",
          { fields: encodeFields({ status: "cancelled" }) },
        );
      }
      const alertId = crypto.randomUUID();
      await firestoreRequest(context.firebaseToken, `/timerAlerts/${alertId}`, "PATCH", {
        fields: encodeFields({
          userId: context.userId,
          subscriptionId: data.subscriptionId,
          token,
          deadline: data.deadline,
          minutes: data.minutes,
          status: "pending",
        }),
      });
      return { ok: true as const, alertId };
    } catch {
      return {
        ok: false as const,
        error:
          "The timer is running, but its closed-app alert could not be saved. Check Firebase setup.",
      };
    }
  });

export const cancelPushTimer = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input) => alertIdInput.parse(input))
  .handler(async ({ data, context }) => {
    try {
      const { firestoreRequest, encodeFields, decodeFields } =
        await import("@/features/account/firestore.server");
      const document = await firestoreRequest(
        context.firebaseToken,
        `/timerAlerts/${data.alertId}`,
      );
      const alert = alertData.parse(decodeFields(document));
      if (!ownedBy(alert, context.userId))
        return { ok: false as const, error: "This alert does not belong to your account." };
      await firestoreRequest(
        context.firebaseToken,
        `/timerAlerts/${data.alertId}?updateMask.fieldPaths=status`,
        "PATCH",
        { fields: encodeFields({ status: "cancelled" }) },
      );
      return { ok: true as const };
    } catch {
      return {
        ok: false as const,
        error: "The closed-app alert could not be cancelled. Please try again.",
      };
    }
  });

export const disablePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input) => subscriptionIdInput.parse(input))
  .handler(async ({ data, context }) => {
    try {
      const { firestoreRequest } = await import("@/features/account/firestore.server");
      await firestoreRequest(
        context.firebaseToken,
        `/users/${context.userId}/devices/${data.subscriptionId}`,
        "DELETE",
      );
      return { ok: true as const };
    } catch {
      return {
        ok: false as const,
        error: "Closed-app alerts could not be turned off. Please try again.",
      };
    }
  });
