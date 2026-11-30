CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, token)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own push subscriptions"
ON public.push_subscriptions
FOR ALL
TO authenticated
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX push_subscriptions_user_id_idx ON public.push_subscriptions (user_id);

CREATE TABLE public.timer_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subscription_id uuid NOT NULL REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  minutes integer NOT NULL CHECK (minutes BETWEEN 1 AND 180),
  deadline timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'cancelled', 'failed')),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timer_alerts TO authenticated;
GRANT ALL ON public.timer_alerts TO service_role;
ALTER TABLE public.timer_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own timer alerts"
ON public.timer_alerts
FOR ALL
TO authenticated
USING (
  user_id = (select auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.push_subscriptions
    WHERE push_subscriptions.id = timer_alerts.subscription_id
      AND push_subscriptions.user_id = (select auth.uid())
  )
)
WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.push_subscriptions
    WHERE push_subscriptions.id = timer_alerts.subscription_id
      AND push_subscriptions.user_id = (select auth.uid())
  )
);
CREATE INDEX timer_alerts_user_id_idx ON public.timer_alerts (user_id);
CREATE INDEX timer_alerts_subscription_id_idx ON public.timer_alerts (subscription_id);
CREATE INDEX timer_alerts_due_idx ON public.timer_alerts (deadline) WHERE status = 'pending';