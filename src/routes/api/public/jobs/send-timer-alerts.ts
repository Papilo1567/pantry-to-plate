import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const jobBody = z.object({ job: z.literal("send-due-timer-alerts") }).strict();
const dueAlertSchema = z.object({
  userId: z.string(),
  subscriptionId: z.string().uuid(),
  token: z.string(),
  deadline: z.number(),
  status: z.enum(["pending", "sending"]),
  leaseUntil: z.number().optional(),
});
const gatewayUrl = "https://connector-gateway.lovable.dev/firebase_messaging";

export const Route = createFileRoute("/api/public/jobs/send-timer-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        if (!jobBody.safeParse(await request.json().catch(() => null)).success)
          return Response.json({ error: "Invalid scheduled job body" }, { status: 400 });
        const lovableApiKey = process.env["LOVABLE_API_KEY"];
        const connectionApiKey = process.env["FIREBASE_MESSAGING_API_KEY"];
        const account = process.env["FIREBASE_SERVICE_ACCOUNT_JSON"];
        if (!lovableApiKey || !connectionApiKey || !account)
          return Response.json(
            { error: "Firebase background delivery setup is incomplete." },
            { status: 503 },
          );
        try {
          const { firestoreRequest, getFirestoreAdminToken, decodeFields, encodeFields } =
            await import("@/features/account/firestore.server");
          const adminToken = await getFirestoreAdminToken(account);
          const now = Date.now();
          const rows = await firestoreRequest(adminToken, ":runQuery", "POST", {
            structuredQuery: {
              from: [{ collectionId: "timerAlerts" }],
              where: {
                compositeFilter: {
                  op: "AND",
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: "status" },
                        op: "IN",
                        value: {
                          arrayValue: {
                            values: [{ stringValue: "pending" }, { stringValue: "sending" }],
                          },
                        },
                      },
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: "deadline" },
                        op: "LESS_THAN_OR_EQUAL",
                        value: { integerValue: String(now) },
                      },
                    },
                  ],
                },
              },
              orderBy: [{ field: { fieldPath: "deadline" }, direction: "ASCENDING" }],
              limit: 30,
            },
          });
          const counts = { sent: 0, retried: 0, failed: 0, skipped: 0 };
          for (const row of rows) {
            if (!row.document) continue;
            const parsed = dueAlertSchema.safeParse(decodeFields(row.document));
            if (!parsed.success) {
              counts.failed++;
              continue;
            }
            const alert = parsed.data;
            if (alert.status === "sending" && (alert.leaseUntil ?? 0) > now) {
              counts.skipped++;
              continue;
            }
            const id = z.string().uuid().parse(row.document.name.split("/").at(-1));
            try {
              await firestoreRequest(
                adminToken,
                `/timerAlerts/${id}?updateMask.fieldPaths=status&updateMask.fieldPaths=leaseUntil&currentDocument.updateTime=${encodeURIComponent(row.document.updateTime)}`,
                "PATCH",
                { fields: encodeFields({ status: "sending", leaseUntil: now + 120000 }) },
              );
            } catch {
              counts.skipped++;
              continue;
            }
            // A disabled device must not receive a previously scheduled notification.
            try {
              await firestoreRequest(
                adminToken,
                `/users/${alert.userId}/devices/${alert.subscriptionId}`,
              );
            } catch {
              await firestoreRequest(
                adminToken,
                `/timerAlerts/${id}?updateMask.fieldPaths=status`,
                "PATCH",
                { fields: encodeFields({ status: "cancelled" }) },
              );
              counts.skipped++;
              continue;
            }
            try {
              const response = await fetch(`${gatewayUrl}/v1/projects/_/messages:send`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${lovableApiKey}`,
                  "X-Connection-Api-Key": connectionApiKey,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  message: {
                    token: alert.token,
                    notification: {
                      title: "Pantry to Plate — Time’s up!",
                      body: "Check your food. Your kitchen timer has finished.",
                    },
                    data: { path: "/" },
                    webpush: { notification: { tag: "kitchen-timer", requireInteraction: true } },
                  },
                }),
              });
              const retryable = response.status === 429 || response.status >= 500;
              if (!response.ok) {
                await response.text();
                console.error(`Firebase timer delivery failed (${response.status})`);
              }
              await firestoreRequest(
                adminToken,
                `/timerAlerts/${id}?updateMask.fieldPaths=status`,
                "PATCH",
                {
                  fields: encodeFields({
                    status: response.ok ? "sent" : retryable ? "pending" : "failed",
                  }),
                },
              );
              if (response.ok) counts.sent++;
              else if (retryable) counts.retried++;
              else counts.failed++;
            } catch {
              counts.retried++; /* The expired lease allows the next scheduled run to retry. */
            }
          }
          return Response.json({ success: counts.failed === 0, ...counts });
        } catch {
          return Response.json(
            {
              error:
                "Firebase timer delivery could not reach storage. Check service account permissions and Firestore indexes.",
            },
            { status: 503 },
          );
        }
      },
    },
  },
});
