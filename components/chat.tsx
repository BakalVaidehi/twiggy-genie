"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useState } from "react";

type Cart = {
  restaurant: { name: string } | null;
  items: { dishId: string; name: string; price: number; quantity: number }[];
  total: number;
  warnings: string[];
};
type Order = { orderId: string; status: string; total: number; etaMinutes: number };

export function Chat({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [transport] = useState(
    () => new DefaultChatTransport({ api: "/api/chat", headers: { Authorization: `Bearer ${token}` } }),
  );
  const { messages, sendMessage, status, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";

  const parts = messages.flatMap((m) => m.parts);
  const tools = parts.filter((p) => p.type === "dynamic-tool" && p.state === "output-available");
  const orderId = tools
    .map((p) => (p.type === "dynamic-tool" && p.toolName === "place_order" ? (p.output as { orderId?: string }).orderId : undefined))
    .findLast(Boolean);

  const get = useCallback(async (path: string) => {
    const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) onLogout();
    return res.ok ? res.json() : null;
  }, [token, onLogout]);

  // The cart refreshes whenever a tool finishes.
  useEffect(() => {
    get("/api/cart").then(setCart);
  }, [get, tools.length]);

  useEffect(() => {
    if (!orderId) return;
    const load = () => get(`/api/orders/${orderId}`).then(setOrder);
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [get, orderId]);

  function send(message: string) {
    if (!message.trim() || busy) return;
    sendMessage({ text: message });
    setText("");
  }

  const waiting = !busy && messages.at(-1)?.parts.some((p) =>
    p.type === "dynamic-tool" && p.state === "output-available" &&
    Boolean((p.output as { confirmationId?: string }).confirmationId));

  return (
    <div className="shell">
      <header><strong>Twiggy Genie</strong><button className="link" onClick={onLogout}>Log out</button></header>
      <main>
        <div className="log" aria-live="polite">
          {!messages.length && <p className="hint">Try: “Something spicy under ₹300 that arrives in 30 minutes.”</p>}
          {messages.map((m) => (
            <div key={m.id} className={m.role}>
              {m.parts.map((p, i) => {
                if (p.type === "text") return <p key={i}>{p.text}</p>;
                if (p.type !== "dynamic-tool") return null;
                return (
                  <details key={i}>
                    <summary>{p.toolName.replaceAll("_", " ")}{p.state === "output-available" ? "" : " …"}</summary>
                    <pre>{JSON.stringify({ input: p.input, result: p.state === "output-available" ? p.output : p.state }, null, 2)}</pre>
                  </details>
                );
              })}
            </div>
          ))}
          {busy && <p className="hint">Genie is working…</p>}
          {error && <p role="alert" className="error">{error.message}</p>}
        </div>
        {waiting && <button className="primary" onClick={() => send("Yes, place the order")}>Yes, place the order</button>}
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="What would you like to eat?" aria-label="Message" />
          <button className="primary" disabled={busy}>Send</button>
        </form>
      </main>
      <aside>
        <section className="bill">
          <h2>Your cart</h2>
          {!cart?.items.length ? <p className="hint">Nothing here yet.</p> : (
            <>
              <p>{cart.restaurant?.name}</p>
              <ul>{cart.items.map((i) => <li key={i.dishId}><span>{i.quantity} × {i.name}</span><span>₹{i.price * i.quantity}</span></li>)}</ul>
              <p className="total"><span>Total</span><span>₹{cart.total}</span></p>
              {cart.warnings.map((w) => <p key={w} className="error">{w}</p>)}
            </>
          )}
        </section>
        {order && (
          <section className="bill">
            <h2>Latest order</h2>
            <p>{order.status.replaceAll("_", " ").toLowerCase()}</p>
            <p className="total"><span>About {order.etaMinutes} min</span><span>₹{order.total}</span></p>
          </section>
        )}
      </aside>
    </div>
  );
}
