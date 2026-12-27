"use client";
import { useEffect } from "react";
import { IDLE_MINUTES } from "@/lib/session";

const KEY = "lastActive";
export const markActive = () => sessionStorage.setItem(KEY, String(Date.now()));

/** Calls onIdle after 30 minutes without input, including time asleep or in another tab. */
export function useIdleLogout(token: string | null, onIdle: () => void) {
  useEffect(() => {
    if (!token) return;
    let pinged = Date.now();
    const expired = () => Date.now() - Number(sessionStorage.getItem(KEY) ?? Date.now()) >= IDLE_MINUTES * 60_000;
    const check = () => { if (expired()) onIdle(); };
    const active = () => {
      if (expired()) return onIdle(); // coming back late does not revive the session
      markActive();
      // Tell the server now and then that someone is still here.
      if (Date.now() - pinged > 5 * 60_000) {
        pinged = Date.now();
        fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` } });
      }
    };
    check();
    const events = ["pointerdown", "pointermove", "keydown", "scroll"];
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 15_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, active));
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [token, onIdle]);
}
