import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, LoaderCircle, Pause, Play, RotateCcw, Timer, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/features/account/provider";
import { useSyncedState } from "@/features/account/use-synced-state";
import { AuthForm } from "@/features/account/auth-form";
import { enablePush } from "./firebase-messaging";
import {
  cancelPushTimer,
  disablePushSubscription,
  registerPushSubscription,
  schedulePushTimer,
} from "./push-alerts.functions";
import { remainingSeconds, savedTimer } from "./contracts";

const STORAGE_KEY = "pantry-to-plate-timer";
const PUSH_SUBSCRIPTION_KEY = "pantry-to-plate-push-subscription";
const ACTIVE_ALERT_KEY = "pantry-to-plate-active-alert";

export function KitchenTimer() {
  const { user } = useAccount();
  const userId = user?.uid ?? null;
  const [timer, setTimer, timerSync] = useSyncedState("timer", savedTimer, {
    minutes: 10,
    seconds: 600,
    deadline: null,
    finished: false,
  });
  const { minutes, deadline, finished } = timer;
  const setMinutes = (minutes: number) =>
    setTimer((old) => ({ ...old, minutes, seconds: minutes * 60 }));
  const setDeadline = (deadline: number | null) =>
    setTimer((old) => ({
      ...old,
      deadline,
      seconds:
        deadline === null && old.deadline !== null
          ? remainingSeconds(old.deadline, Date.now())
          : old.seconds,
    }));
  const setFinished = (finished: boolean) => setTimer((old) => ({ ...old, finished }));
  const [seconds, setSeconds] = useState(600);
  const [ready, setReady] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [notice, setNotice] = useState("");
  const [showSignIn, setShowSignIn] = useState(false);
  const [pushSubscriptionId, setPushSubscriptionId] = useState<string | null>(null);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const notification = useRef<Notification | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const notified = useRef(false);
  const activeAlertRef = useRef<string | null>(null);
  const registerSubscription = useServerFn(registerPushSubscription);
  const scheduleAlert = useServerFn(schedulePushTimer);
  const cancelAlert = useServerFn(cancelPushTimer);
  const disableSubscription = useServerFn(disablePushSubscription);

  useEffect(() => {
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const parsed = savedTimer.safeParse(value);
      if (parsed.success) {
        const timer = parsed.data;
        setTimer(timer);
        setSeconds(
          timer.deadline === null ? timer.seconds : remainingSeconds(timer.deadline, Date.now()),
        );
      }
    } catch {
      /* Browser storage may be unavailable. */
    }
    setReady(true);
    return () => {
      void audio.current?.close();
      notification.current?.close();
      void wakeLock.current?.release();
    };
  }, []);

  useEffect(() => {
    if (deadline === null) setSeconds(timer.seconds);
  }, [timer.seconds, deadline]);

  useEffect(() => {
    let subscriptionId: string | null = null;
    let alertId: string | null = null;
    if (userId) {
      try {
        subscriptionId = localStorage.getItem(`${PUSH_SUBSCRIPTION_KEY}:${userId}`);
        alertId = localStorage.getItem(`${ACTIVE_ALERT_KEY}:${userId}`);
      } catch {
        /* Storage is optional. */
      }
    }
    setPushSubscriptionId(subscriptionId);
    setActiveAlertId(alertId);
    activeAlertRef.current = alertId;
    setShowSignIn(false);
  }, [userId]);

  useEffect(() => {
    if (!ready || userId) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ minutes, seconds, deadline, finished }));
    } catch {
      /* Keep the timer usable without browser storage. */
    }
  }, [ready, userId, minutes, seconds, deadline, finished]);

  useEffect(() => {
    if (!ready || !userId) return;
    try {
      if (pushSubscriptionId)
        localStorage.setItem(`${PUSH_SUBSCRIPTION_KEY}:${userId}`, pushSubscriptionId);
      else localStorage.removeItem(`${PUSH_SUBSCRIPTION_KEY}:${userId}`);
      if (activeAlertId) localStorage.setItem(`${ACTIVE_ALERT_KEY}:${userId}`, activeAlertId);
      else localStorage.removeItem(`${ACTIVE_ALERT_KEY}:${userId}`);
    } catch {
      /* Push registration still works for this session. */
    }
  }, [ready, userId, pushSubscriptionId, activeAlertId]);

  function storeActiveAlert(alertId: string | null) {
    activeAlertRef.current = alertId;
    setActiveAlertId(alertId);
  }

  async function cancelScheduledAlert() {
    const alertId = activeAlertRef.current;
    if (!alertId) return true;
    storeActiveAlert(null);
    const result = await cancelAlert({ data: { alertId } });
    if (!result.ok) {
      storeActiveAlert(alertId);
      setNotice(result.error);
      return false;
    }
    return true;
  }

  async function saveScheduledAlert(subscriptionId: string, alertDeadline: number) {
    const result = await scheduleAlert({
      data: { subscriptionId, deadline: alertDeadline, minutes },
    });
    if (!result.ok) {
      setNotice(result.error);
      return false;
    }
    storeActiveAlert(result.alertId);
    return true;
  }

  async function enableAlerts() {
    if (!("Notification" in window)) {
      setNotice("Notifications aren’t supported here. Sound will work while this page is active.");
      return;
    }
    if (window.top !== window.self) {
      setNotice("Open the app in its own tab to allow notifications.");
      return;
    }
    try {
      const value = await Notification.requestPermission();
      setPermission(value);
      setNotice(
        value === "granted"
          ? "Notifications allowed. Your phone may silence or delay alerts in the background."
          : "Notifications weren’t allowed. You can change this in your browser’s site settings.",
      );
    } catch {
      setNotice(
        "Notifications couldn’t be enabled. Open the app in its own tab and check your browser’s site settings.",
      );
    }
  }

  async function enableClosedAppAlerts() {
    if (!userId) {
      setShowSignIn(true);
      setNotice("Sign in first so this device can receive your private timer alerts.");
      return;
    }
    setPushBusy(true);
    try {
      const registration = await enablePush();
      if (registration.status === "not-configured") {
        setNotice(
          "Firebase web push isn’t fully configured. Update the connection and select Include web push.",
        );
        return;
      }
      if (registration.status === "unsupported") {
        setNotice(
          "This browser doesn’t support closed-app push notifications. Keep the page open for the alarm.",
        );
        return;
      }
      if (registration.status === "open-in-new-tab") {
        setNotice("Open the app in its own tab, then select Enable closed-app alerts again.");
        return;
      }
      if (registration.status === "denied") {
        setNotice(
          "Notification permission wasn’t granted. Allow notifications in your browser’s site settings.",
        );
        return;
      }

      const saved = await registerSubscription({ data: { token: registration.token } });
      if (!saved.ok) {
        setNotice(saved.error);
        return;
      }
      setPushSubscriptionId(saved.subscriptionId);
      setShowSignIn(false);
      if (deadline !== null) {
        const scheduled = await saveScheduledAlert(saved.subscriptionId, deadline);
        if (scheduled) setNotice("Closed-app alerts are on, and this timer’s alert is saved.");
      } else {
        setNotice("Closed-app alerts are on. Your next timer will be saved for delivery.");
      }
    } catch {
      setNotice("This device couldn’t be registered. Open the app in its own tab and try again.");
    } finally {
      setPushBusy(false);
    }
  }

  async function turnOffClosedAppAlerts() {
    if (!pushSubscriptionId) return;
    setPushBusy(true);
    const result = await disableSubscription({ data: { subscriptionId: pushSubscriptionId } });
    if (!result.ok) setNotice(result.error);
    else {
      setPushSubscriptionId(null);
      storeActiveAlert(null);
      setNotice(
        "Closed-app alerts are off for this device. The on-page timer and alarm still work.",
      );
    }
    setPushBusy(false);
  }

  async function prepareSound() {
    try {
      if (!audio.current || audio.current.state === "closed") audio.current = new AudioContext();
      await audio.current.resume();
    } catch {
      setNotice("Sound is unavailable. Keep this page visible and watch the timer.");
    }
  }
  async function keepAwake() {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try {
      wakeLock.current = await navigator.wakeLock.request("screen");
    } catch {
      /* Wake locks are optional and may be denied by the device. */
    }
  }

  async function startOrPause() {
    setFinished(false);
    if (deadline !== null) {
      setSeconds(remainingSeconds(deadline, Date.now()));
      setDeadline(null);
      await cancelScheduledAlert();
      return;
    }

    void prepareSound();
    if (permission === "default") void enableAlerts();
    void keepAwake();
    const duration = seconds > 0 ? seconds : minutes * 60;
    const nextDeadline = Date.now() + duration * 1000;
    setSeconds(duration);
    setDeadline(nextDeadline);
    if (pushSubscriptionId) {
      setNotice("Saving the closed-app alert…");
      const scheduled = await saveScheduledAlert(pushSubscriptionId, nextDeadline);
      if (scheduled)
        setNotice("Timer running. The closed-app alert is saved and checked once per minute.");
    }
  }

  useEffect(() => {
    if (deadline === null) {
      void wakeLock.current?.release();
      return;
    }
    const tick = () => {
      const next = remainingSeconds(deadline, Date.now());
      setSeconds(next);
      if (next === 0) {
        setDeadline(null);
        setFinished(true);
        void cancelScheduledAlert();
      }
    };
    const visible = () => {
      tick();
      if (document.visibilityState === "visible") void keepAwake();
    };
    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", tick);
    };
  }, [deadline]);

  useEffect(() => {
    if (!finished) {
      notified.current = false;
      notification.current?.close();
      return;
    }
    const ring = () => {
      const context = audio.current;
      if (!context || context.state !== "running") return;
      for (let i = 0; i < 3; i++) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + i * 0.28;
        oscillator.frequency.value = i % 2 ? 880 : 660;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
        gain.gain.linearRampToValueAtTime(0, start + 0.2);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.22);
      }
    };
    if (!notified.current) {
      notified.current = true;
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          notification.current = new Notification("Pantry to Plate — Time’s up!", {
            body: "Check your food. Your kitchen timer has finished.",
            tag: "kitchen-timer",
            requireInteraction: true,
          });
          notification.current.onclick = () => {
            window.focus();
            notification.current?.close();
          };
        } catch {
          setNotice(
            "This browser can’t show timer notifications yet. Keep this page visible for the alarm.",
          );
        }
      }
    }
    ring();
    const interval = window.setInterval(ring, 1800);
    return () => window.clearInterval(interval);
  }, [finished]);

  return (
    <div className="timer-tool">
      <h3>
        <Timer size={17} className="text-primary" />
        Kitchen timer
      </h3>
      <div className="timer-digits" role="timer" aria-label="Time remaining">
        {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
      </div>
      <div className="timer-controls">
        <Input
          aria-label="Timer minutes"
          type="number"
          min={1}
          max={180}
          value={minutes}
          disabled={deadline !== null}
          className="timer-input"
          onChange={(e) => {
            const value = Math.min(180, Math.max(1, Number(e.target.value) || 1));
            setMinutes(value);
            setSeconds(value * 60);
            setFinished(false);
          }}
        />
        <span className="text-xs text-muted-foreground">min</span>
        <Button
          size="icon"
          disabled={!ready}
          aria-label={deadline === null ? "Start timer" : "Pause timer"}
          title={deadline === null ? "Start timer" : "Pause timer"}
          onClick={() => {
            void startOrPause();
          }}
        >
          {deadline === null ? <Play /> : <Pause />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          aria-label="Reset timer"
          title="Reset timer"
          onClick={() => {
            setTimer((old) => ({
              ...old,
              deadline: null,
              seconds: old.minutes * 60,
              finished: false,
            }));
            setSeconds(minutes * 60);
            void cancelScheduledAlert();
          }}
        >
          <RotateCcw />
        </Button>
      </div>
      {finished && (
        <Button
          className="mt-3"
          variant="destructive"
          onClick={() => {
            setFinished(false);
            notification.current?.close();
          }}
        >
          <VolumeX />
          Stop alarm
        </Button>
      )}
      <p className="section-copy" role="status">
        {finished
          ? "Time’s up! Check your food."
          : deadline !== null
            ? "Timer running. Your countdown is saved if you leave."
            : "Ready when you are."}
      </p>
      <Button
        className="mt-3"
        variant="outline"
        size="sm"
        onClick={() => {
          void prepareSound();
          void enableAlerts();
        }}
      >
        {permission === "denied" ? <BellOff /> : <Bell />}
        {permission === "granted" ? "Notifications allowed" : "Allow timer notifications"}
      </Button>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant={pushSubscriptionId ? "secondary" : "outline"}
          size="sm"
          disabled={pushBusy || !ready}
          onClick={() => {
            void (pushSubscriptionId ? turnOffClosedAppAlerts() : enableClosedAppAlerts());
          }}
        >
          {pushBusy ? <LoaderCircle className="animate-spin" /> : <Bell />}
          {pushSubscriptionId ? "Turn off closed-app alerts" : "Enable closed-app alerts"}
        </Button>
      </div>
      {showSignIn && !userId && (
        <div className="mt-3">
          <AuthForm />
        </div>
      )}
      {userId && (
        <p className="section-copy" role="status">
          {timerSync.error ||
            (timerSync.saving
              ? "Saving timer…"
              : timerSync.loaded
                ? "Timer synced"
                : "Loading timer…")}
        </p>
      )}
      {notice && (
        <p className="section-copy" role="status">
          {notice}
        </p>
      )}
      <p className="section-copy">
        The audible alarm needs this page open. Closed-app push alerts are checked once per minute,
        so they can arrive up to a minute late; phone settings may also delay them.
      </p>
    </div>
  );
}
