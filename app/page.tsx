"use client";
import { useCallback, useState, useSyncExternalStore } from "react";
import { AuthForm } from "@/components/auth-form";
import { Chat } from "@/components/chat";
import { markActive, useIdleLogout } from "@/components/idle";
import { IDLE_MINUTES } from "@/lib/session";

const noSubscribe = () => () => {};

export default function Home() {
  // The token lives in this browser tab only; closing the tab logs out.
  const saved = useSyncExternalStore(noSubscribe, () => sessionStorage.getItem("token"), () => null);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [notice, setNotice] = useState("");
  const current = token === undefined ? saved : token;

  const login = useCallback((t: string) => {
    markActive();
    sessionStorage.setItem("token", t);
    setNotice("");
    setToken(t);
  }, []);
  const logout = useCallback(() => {
    const old = sessionStorage.getItem("token");
    if (old) fetch("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${old}` } });
    sessionStorage.removeItem("token");
    setToken(null);
  }, []);
  const timedOut = useCallback(() => {
    setNotice(`You were logged out after ${IDLE_MINUTES} minutes without activity.`);
    logout();
  }, [logout]);

  useIdleLogout(current, timedOut);

  return current
    ? <Chat token={current} onLogout={logout} />
    : <AuthForm onToken={login} notice={notice} />;
}
