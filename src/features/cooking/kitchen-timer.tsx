import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, Pause, Play, RotateCcw, Timer, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { remainingSeconds, savedTimer } from "./contracts";

const STORAGE_KEY = "pantry-to-plate-timer";

export function KitchenTimer() {
  const [minutes, setMinutes] = useState(10);
  const [seconds, setSeconds] = useState(600);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [ready, setReady] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [notice, setNotice] = useState("");
  const audio = useRef<AudioContext | null>(null);
  const notification = useRef<Notification | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);
  const notified = useRef(false);

  useEffect(() => {
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const parsed = savedTimer.safeParse(value);
      if (parsed.success) {
        const timer = parsed.data;
        setMinutes(timer.minutes);
        setSeconds(timer.deadline === null ? timer.seconds : remainingSeconds(timer.deadline, Date.now()));
        setDeadline(timer.deadline);
        setFinished(timer.finished);
      }
    } catch { /* Browser storage may be unavailable. */ }
    setReady(true);
    return () => { void audio.current?.close(); notification.current?.close(); void wakeLock.current?.release(); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ minutes, seconds, deadline, finished })); }
    catch { /* Keep the timer usable without browser storage. */ }
  }, [ready, minutes, seconds, deadline, finished]);

  async function enableAlerts() {
    if (!("Notification" in window)) { setNotice("Notifications aren’t supported here. Sound will work while this page is active."); return; }
    if (window.top !== window.self) { setNotice("Open the app in its own tab to allow notifications."); return; }
    try {
      const value = await Notification.requestPermission();
      setPermission(value);
      setNotice(value === "granted" ? "Notifications allowed. Your phone may silence or delay alerts in the background." : "Notifications weren’t allowed. You can change this in your browser’s site settings.");
    } catch { setNotice("Notifications couldn’t be enabled. Open the app in its own tab and check your browser’s site settings."); }
  }

  async function prepareSound() {
    try {
      if (!audio.current || audio.current.state === "closed") audio.current = new AudioContext();
      await audio.current.resume();
    } catch { setNotice("Sound is unavailable. Keep this page visible and watch the timer."); }
  }
  async function keepAwake() {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try { wakeLock.current = await navigator.wakeLock.request("screen"); }
    catch { /* Wake locks are optional and may be denied by the device. */ }
  }
  useEffect(() => {
    if (deadline === null) { void wakeLock.current?.release(); return; }
    const tick = () => {
      const next = remainingSeconds(deadline, Date.now());
      setSeconds(next);
      if (next === 0) { setDeadline(null); setFinished(true); }
    };
    const visible = () => { tick(); if (document.visibilityState === "visible") void keepAwake(); };
    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", tick);
    return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", visible); window.removeEventListener("pageshow", tick); };
  }, [deadline]);

  useEffect(() => {
    if (!finished) { notified.current = false; notification.current?.close(); return; }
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
        oscillator.connect(gain); gain.connect(context.destination);
        oscillator.start(start); oscillator.stop(start + 0.22);
      }
    };
    if (!notified.current) {
      notified.current = true;
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          notification.current = new Notification("Pantry to Plate — Time’s up!", { body: "Check your food. Your kitchen timer has finished.", tag: "kitchen-timer", requireInteraction: true });
          notification.current.onclick = () => { window.focus(); notification.current?.close(); };
        } catch { setNotice("This browser can’t show timer notifications yet. Keep this page visible for the alarm."); }
      }
    }
    ring();
    const interval = window.setInterval(ring, 1800);
    return () => window.clearInterval(interval);
  }, [finished]);

  return <div className="timer-tool">
    <h3><Timer size={17} className="text-primary" />Kitchen timer</h3>
    <div className="timer-digits" role="timer" aria-label="Time remaining">{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</div>
    <div className="timer-controls">
      <Input aria-label="Timer minutes" type="number" min={1} max={180} value={minutes} disabled={deadline !== null} className="timer-input" onChange={e => {
        const value = Math.min(180, Math.max(1, Number(e.target.value) || 1));
        setMinutes(value); setSeconds(value * 60); setFinished(false);
      }} />
      <span className="text-xs text-muted-foreground">min</span>
      <Button size="icon" disabled={!ready} aria-label={deadline === null ? "Start timer" : "Pause timer"} title={deadline === null ? "Start timer" : "Pause timer"} onClick={() => {
        setFinished(false);
        if (deadline !== null) { setSeconds(remainingSeconds(deadline, Date.now())); setDeadline(null); }
        else {
          void prepareSound();
          if (permission === "default") void enableAlerts();
          void keepAwake();
          const duration = seconds > 0 ? seconds : minutes * 60;
          setSeconds(duration); setDeadline(Date.now() + duration * 1000);
        }
      }}>{deadline === null ? <Play /> : <Pause />}</Button>
      <Button size="icon" variant="outline" aria-label="Reset timer" title="Reset timer" onClick={() => { setDeadline(null); setSeconds(minutes * 60); setFinished(false); }}><RotateCcw /></Button>
    </div>
    {finished && <Button className="mt-3" variant="destructive" onClick={() => { setFinished(false); notification.current?.close(); }}><VolumeX />Stop alarm</Button>}
    <p className="section-copy" role="status">{finished ? "Time’s up! Check your food." : deadline !== null ? "Timer running. Your countdown is saved if you leave." : "Ready when you are."}</p>
    <Button className="mt-3" variant="outline" size="sm" onClick={() => { void prepareSound(); void enableAlerts(); }}>{permission === "denied" ? <BellOff /> : <Bell />}{permission === "granted" ? "Notifications allowed" : "Allow timer notifications"}</Button>
    {notice && <p className="section-copy" role="status">{notice}</p>}
    <p className="section-copy">Keep this page open for the alarm. Switching apps or locking your phone can delay it. There’s no browser permission for guaranteed background alarms; use your phone’s timer as a backup.</p>
  </div>;
}