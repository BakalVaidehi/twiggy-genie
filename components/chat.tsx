"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useRef, useState } from "react";
import { mealNow } from "@/lib/meal";
import { Bowl, Mic, Send } from "./icons";
import { speak, useVoice } from "./voice";

type Cart = {
  restaurant: { name: string } | null;
  items: { dishId: string; name: string; price: number; quantity: number }[];
  total: number;
  warnings: string[];
};
type Order = { orderId: string; status: string; total: number; etaMinutes: number };

type Past = {
  orderId: string; restaurant: string; status: string; total: number; placedAt: string;
  items: { dishId: string; name: string; quantity: number }[];
};
const STEPS = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
const LABELS: Record<string, string> = {
  search_restaurants: "Searched restaurants", get_menu: "Read the menu", add_to_cart: "Updated your cart",
  view_cart: "Checked your cart", preview_order: "Prepared your order preview", place_order: "Order step",
  track_order: "Checked order status", cancel_order: "Cancelled order",
};
const nice = (s: string) => s.toLowerCase().replaceAll("_", " ");
// Genie writes **bold**; show it as bold without pulling in a Markdown library.
const rich = (text: string) =>
  text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

export function Chat({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [transport] = useState(
    () => new DefaultChatTransport({ api: "/api/chat", headers: { Authorization: `Bearer ${token}` } }),
  );
  const { messages, sendMessage, status, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";
  const [profile, setProfile] = useState<{ city: string; diet: string; allergens: string[] } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const meal = mealNow();
  const [history, setHistory] = useState<Past[]>([]);
  const [usual, setUsual] = useState<{ restaurant: string; times: number } | null>(null);
  const [aloud, setAloud] = useState(false);
  const spoken = useRef("");

  const parts = messages.flatMap((m) => m.parts);
  const tools = parts.filter((p) => p.type === "dynamic-tool" && p.state === "output-available");
  const orderId = tools
    .map((p) => (p.type === "dynamic-tool" && p.toolName === "place_order" ? (p.output as { orderId?: string }).orderId : undefined))
    .findLast(Boolean);

  const get = useCallback(async (path: string) => {
    // Display refreshes are marked so they do not extend the session.
    const res = await fetch(path, { headers: { Authorization: `Bearer ${token}`, "x-background": "1" } });
    if (res.status === 401) onLogout();
    return res.ok ? res.json() : null;
  }, [token, onLogout]);

  useEffect(() => { if (error?.message.includes("Unauthorized")) onLogout(); }, [error, onLogout]);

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

  useEffect(() => { get("/api/profile").then(setProfile); }, [get]);
  useEffect(() => { get("/api/orders/usual").then((r) => setUsual(r?.usual ?? null)); }, [get, orderId]);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "nearest" }); }, [messages]);

  // Reload when an order is placed or its status moves on.
  useEffect(() => { get("/api/orders").then((r) => setHistory(r?.orders ?? [])); }, [get, orderId, order?.status]);

  async function change(path: string, init: RequestInit) {
    await fetch(path, { ...init, headers: { Authorization: `Bearer ${token}` } });
    setCart(await get("/api/cart"));
    if (orderId) setOrder(await get(`/api/orders/${orderId}`));
  }
  const setQuantity = (dishId: string, quantity: number) =>
    change("/api/cart", { method: "POST", body: JSON.stringify({ dishId, quantity }) });

  function send(message: string) {
    if (!message.trim() || busy) return;
    sendMessage({ text: message });
    setText("");
  }

  const waiting = !busy && messages.at(-1)?.parts.some((p) =>
    p.type === "dynamic-tool" && p.state === "output-available" &&
    Boolean((p.output as { confirmationId?: string }).confirmationId));

  // Speaking by voice turns spoken replies on; the header button turns them off.
  const voice = useVoice((heard) => { setAloud(true); send(heard); });

  useEffect(() => {
    const last = messages.at(-1);
    if (!aloud || busy || last?.role !== "assistant" || spoken.current === last.id) return;
    spoken.current = last.id;
    speak(last.parts.map((p) => (p.type === "text" ? p.text : "")).join(" "));
  }, [aloud, busy, messages]);

  return (
    <div className="shell">
      <header>
        <p className="brand"><Bowl /> Twiggy Genie</p>
        {profile && (
          <p className="who">
            {profile.city} · {profile.diet === "nonveg" ? "non-veg" : profile.diet}
            {profile.allergens.length > 0 && ` · no ${profile.allergens.map(nice).join(", ")}`}
          </p>
        )}
        <button className="ghost" aria-pressed={aloud}
          onClick={() => { if (aloud) window.speechSynthesis?.cancel(); setAloud(!aloud); }}>
          Spoken replies: {aloud ? "on" : "off"}
        </button>
        <button className="ghost" onClick={onLogout}>Log out</button>
      </header>

      <main>
        <div className="log" aria-live="polite" aria-busy={busy}>
          {!messages.length && (
            <div className="empty">
              <h1>What would you like to eat?</h1>
              <p>It’s time for {meal.name}. Ask in your own words, or start with one of these.</p>
              <div className="ideas">
                {usual && (
                  <button onClick={() => send("Order my usual")}>
                    {usual.times > 1 ? "Your usual" : "Last order"} from {usual.restaurant}
                  </button>
                )}
                {meal.ideas.map((i) => <button key={i} onClick={() => send(i)}>{i}</button>)}</div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={m.role}>
              {m.parts.map((p, i) => {
                if (p.type === "text") return <p key={i}>{rich(p.text)}</p>;
                if (p.type !== "dynamic-tool") return null;
                const finished = p.state === "output-available";
                return (
                  <details key={i} className="step">
                    <summary><span className={finished ? "dot done" : "dot"} />{LABELS[p.toolName] ?? p.toolName}{finished ? "" : "…"}</summary>
                    <pre>{JSON.stringify({ tool: p.toolName, input: p.input, result: finished ? p.output : p.state }, null, 2)}</pre>
                  </details>
                );
              })}
            </div>
          ))}
          {busy && <p className="typing"><span /><span /><span /><em>Genie is working</em></p>}
          {error && <p role="alert" className="error">{error.message}</p>}
          <div ref={end} />
        </div>
        {waiting && <button className="primary confirm" onClick={() => send("Yes, place the order")}>Yes, place the order</button>}
        {(voice.listening || voice.problem) && (
          <p role="status" className="muted">{voice.listening ? "Listening… speak now" : voice.problem}</p>
        )}
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {voice.supported && (
            <button type="button" className={voice.listening ? "mic on" : "mic"} onClick={voice.toggle}
              disabled={busy} aria-pressed={voice.listening} aria-label={voice.listening ? "Stop listening" : "Speak your order"}>
              <Mic />
            </button>
          )}
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Try: paneer under ₹250" aria-label="Message" />
          <button className="primary" disabled={busy || !text.trim()} aria-label="Send"><Send /></button>
        </form>
      </main>

      <aside>
        <section className="card">
          <h2>Your cart</h2>
          {!cart?.items.length ? <p className="muted">Your cart is empty. Ask Genie for something tasty.</p> : (
            <>
              <p className="muted">From {cart.restaurant?.name}</p>
              <ul>
                {cart.items.map((i) => (
                  <li key={i.dishId}>
                    <div><strong>{i.name}</strong><span>₹{i.price * i.quantity}</span></div>
                    <div className="stepper">
                      <button onClick={() => setQuantity(i.dishId, i.quantity - 1)} aria-label={`One less ${i.name}`}>−</button>
                      <span>{i.quantity}</span>
                      <button onClick={() => setQuantity(i.dishId, i.quantity + 1)} disabled={i.quantity >= 20} aria-label={`One more ${i.name}`}>+</button>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="total"><span>Total</span><span>₹{cart.total}</span></p>
              {cart.warnings.map((w) => <p key={w} className="warn">{w}</p>)}
              <button className="outline" disabled={busy} onClick={() => send("Preview my order")}>Review order</button>
            </>
          )}
        </section>

        {order && (
          <section className="card">
            <h2>Latest order</h2>
            <p className="total"><span>About {order.etaMinutes} min</span><span>₹{order.total}</span></p>
            {order.status === "CANCELLED" ? <p className="error">Cancelled</p> : (
              <ol className="track">
                {STEPS.map((s, i) => (
                  <li key={s} className={i <= STEPS.indexOf(order.status) ? "done" : ""} aria-current={s === order.status ? "step" : undefined}>
                    {nice(s)}
                  </li>
                ))}
              </ol>
            )}
            {["PLACED", "ACCEPTED"].includes(order.status) && (
              <button className="outline" onClick={() => change(`/api/orders/${order.orderId}`, { method: "DELETE" })}>Cancel order</button>
            )}
          </section>
        )}

        {history.length > 0 && (
          <section className="card">
            <h2>Past orders</h2>
            {history.map((o) => (
              <details key={o.orderId} className="past">
                <summary>
                  <span><strong>{o.restaurant}</strong>
                    <small>{new Date(o.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {nice(o.status)}</small>
                  </span>
                  <span>₹{o.total}</span>
                </summary>
                <ul>{o.items.map((i) => <li key={i.dishId}>{i.quantity} × {i.name}</li>)}</ul>
              </details>
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}
