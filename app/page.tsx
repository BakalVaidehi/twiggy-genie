"use client";
import { useCallback, useState, useSyncExternalStore } from "react";
import { AuthForm } from "@/components/auth-form";
import { Chat } from "@/components/chat";

const noSubscribe = () => () => {};

export default function Home() {
  // The token lives in this browser tab only; closing the tab logs out.
  const saved = useSyncExternalStore(noSubscribe, () => sessionStorage.getItem("token"), () => null);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const current = token === undefined ? saved : token;

  const login = useCallback((t: string) => { sessionStorage.setItem("token", t); setToken(t); }, []);
  const logout = useCallback(() => { sessionStorage.removeItem("token"); setToken(null); }, []);

  return current ? <Chat token={current} onLogout={logout} /> : <AuthForm onToken={login} />;
}
