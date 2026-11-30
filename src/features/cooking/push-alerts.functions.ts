import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSchedulableDeadline } from "./contracts";

const subscriptionInput = z.object({ token: z.string().trim().min(20).max(4096) });
const subscriptionIdInput = z.object({ subscriptionId: z.string().uuid() });
const alertIdInput = z.object({ alertId: z.string().uuid() });
const scheduleInput = subscriptionIdInput.extend({
  deadline: z.number().int().positive(),
  minutes: z.number().int().min(1).max(180),
});

export const registerPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => subscriptionInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: subscription, error } = await context.supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: context.userId,
          token: data.token,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,token" },
      )
      .select("id")
      .single();

    if (error) {
      console.error("Could not register push subscription", error);
      return { ok: false as const, error: "We couldn’t register this device. Please try again." };
    }
    return { ok: true as const, subscriptionId: subscription.id };
  });

export const schedulePushTimer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => scheduleInput.parse(input))
  .handler(async ({ data, context }) => {
    if (!isSchedulableDeadline(data.deadline, Date.now())) {
      return { ok: false as const, error: "This timer deadline is no longer valid. Start the timer again." };
    }

    const { data: subscription, error: subscriptionError } = await context.supabase
      .from("push_subscriptions")
      .select("id")
      .eq("id", data.subscriptionId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (subscriptionError || !subscription) {
      return { ok: false as const, error: "This device is no longer registered. Enable closed-app alerts again." };
    }

    const { error: cancelError } = await context.supabase
      .from("timer_alerts")
      .update({ status: "cancelled" })
      .eq("user_id", context.userId)
      .eq("subscription_id", data.subscriptionId)
      .eq("status", "pending");
    if (cancelError) {
      console.error("Could not replace previous timer alert", cancelError);
      return { ok: false as const, error: "We couldn’t replace the previous alert. Please try again." };
    }

    const { data: alert, error } = await context.supabase
      .from("timer_alerts")
      .insert({
        user_id: context.userId,
        subscription_id: data.subscriptionId,
        minutes: data.minutes,
        deadline: new Date(data.deadline).toISOString(),
        status: "pending",
      })
      .select("id")
      .single();
    if (error) {
      console.error("Could not schedule timer alert", error);
      return { ok: false as const, error: "The timer is running, but the closed-app alert couldn’t be saved." };
    }
    return { ok: true as const, alertId: alert.id };
  });

export const cancelPushTimer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => alertIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("timer_alerts")
      .update({ status: "cancelled" })
      .eq("id", data.alertId)
      .eq("user_id", context.userId)
      .eq("status", "pending");
    if (error) {
      console.error("Could not cancel timer alert", error);
      return { ok: false as const, error: "The closed-app alert couldn’t be cancelled. Please try again." };
    }
    return { ok: true as const };
  });

export const disablePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => subscriptionIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_subscriptions")
      .delete()
      .eq("id", data.subscriptionId)
      .eq("user_id", context.userId);
    if (error) {
      console.error("Could not disable push subscription", error);
      return { ok: false as const, error: "Closed-app alerts couldn’t be turned off. Please try again." };
    }
    return { ok: true as const };
  });
