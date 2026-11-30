import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const jobBody = z.object({ job: z.literal("send-due-timer-alerts") }).strict();
const gatewayUrl = "https://connector-gateway.lovable.dev/firebase_messaging";

type DueAlert = {
  id: string;
  subscription_id: string;
  push_subscriptions: { token: string } | { token: string }[] | null;
};

export const Route = createFileRoute("/api/public/jobs/send-timer-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const parsedBody = jobBody.safeParse(await request.json().catch(() => null));
        if (!parsedBody.success) return Response.json({ error: "Invalid scheduled job body" }, { status: 400 });

        const lovableApiKey = process.env["LOVABLE_API_KEY"];
        const connectionApiKey = process.env["FIREBASE_MESSAGING_API_KEY"];
        if (!lovableApiKey || !connectionApiKey) {
          return Response.json({ error: "Firebase messaging is not configured" }, { status: 500 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("timer_alerts")
          .select("id, subscription_id, push_subscriptions!inner(token)")
          .eq("status", "pending")
          .lte("deadline", new Date().toISOString())
          .order("deadline", { ascending: true })
          .limit(30);
        if (error) {
          console.error("Could not load due timer alerts", error);
          return Response.json({ error: error.message }, { status: 500 });
        }

        const dueAlerts = (data ?? []) as unknown as DueAlert[];
        const counts = { sent: 0, retried: 0, failed: 0, stale: 0, skipped: 0 };
        const providerErrors: string[] = [];

        // The server runtime allows six outbound requests at once.
        for (let offset = 0; offset < dueAlerts.length; offset += 6) {
          await Promise.all(
            dueAlerts.slice(offset, offset + 6).map(async (alert) => {
              const relation = Array.isArray(alert.push_subscriptions)
                ? alert.push_subscriptions[0]
                : alert.push_subscriptions;
              if (!relation?.token) {
                counts.failed += 1;
                return;
              }

              const { data: claimed, error: claimError } = await supabaseAdmin
                .from("timer_alerts")
                .update({ status: "sending" })
                .eq("id", alert.id)
                .eq("status", "pending")
                .select("id")
                .maybeSingle();
              if (claimError) {
                console.error("Could not claim timer alert", claimError);
                counts.failed += 1;
                return;
              }
              if (!claimed) {
                counts.skipped += 1;
                return;
              }

              const response = await fetch(`${gatewayUrl}/v1/projects/_/messages:send`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${lovableApiKey}`,
                  "X-Connection-Api-Key": connectionApiKey,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  message: {
                    token: relation.token,
                    notification: {
                      title: "Pantry to Plate — Time’s up!",
                      body: "Check your food. Your kitchen timer has finished.",
                    },
                    data: { path: "/" },
                    webpush: {
                      notification: { tag: "kitchen-timer", requireInteraction: true },
                    },
                  },
                }),
              });

              if (response.ok) {
                const { error: sentError } = await supabaseAdmin
                  .from("timer_alerts")
                  .update({ status: "sent", sent_at: new Date().toISOString() })
                  .eq("id", alert.id);
                if (sentError) console.error("Push sent but status could not be saved", sentError);
                counts.sent += 1;
                return;
              }

              const errorBody = await response.text();
              console.error(`FCM send failed [${response.status}]: ${errorBody}`);
              const staleToken =
                response.status === 404 ||
                (response.status === 400 && /INVALID_ARGUMENT|UNREGISTERED/i.test(errorBody));
              if (staleToken) {
                await supabaseAdmin.from("push_subscriptions").delete().eq("id", alert.subscription_id);
                counts.stale += 1;
                return;
              }

              const retryable = response.status === 429 || response.status >= 500;
              await supabaseAdmin
                .from("timer_alerts")
                .update({ status: retryable ? "pending" : "failed" })
                .eq("id", alert.id);
              if (retryable) counts.retried += 1;
              else counts.failed += 1;
              providerErrors.push(`FCM send failed [${response.status}]: ${errorBody.slice(0, 1000)}`);
            }),
          );
        }

        return Response.json(
          { success: providerErrors.length === 0, ...counts, providerErrors },
          { status: providerErrors.length > 0 && counts.sent === 0 ? 502 : 200 },
        );
      },
    },
  },
});
