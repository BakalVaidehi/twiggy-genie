"use client";
import { useState } from "react";
import { Bowl, Clock, Shield } from "./icons";

const CITIES = ["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune"];
const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"];

export function AuthForm({ onToken, notice }: { onToken: (token: string) => void; notice?: string }) {
  const [signingUp, setSigningUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = signingUp
      ? { ...Object.fromEntries(f), budget: Number(f.get("budget")), allergens: f.getAll("allergens") }
      : { email: f.get("email"), password: f.get("password") };
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${signingUp ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return onToken(data.token);
      setError(Array.isArray(data.error) ? "Check the form: some fields are not valid." : data.error ?? "Something went wrong.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="landing">
      <section className="hero">
        <p className="brand"><Bowl /> Twiggy Genie</p>
        <h1>Say what you’re craving. We’ll plate the rest.</h1>
        <ul>
          <li><Shield /> Your diet and allergies are checked on every order</li>
          <li><Clock /> Ask for a budget or a delivery time in plain words</li>
          <li><Bowl /> Nothing is ordered until you say yes</li>
        </ul>
      </section>

      <form className="card auth" onSubmit={submit}>
        <h2>{signingUp ? "Create your account" : "Welcome back"}</h2>
        {notice && <p role="status" className="warn">{notice}</p>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password
          <input name="password" type="password" minLength={8} required autoComplete={signingUp ? "new-password" : "current-password"} />
          {signingUp && <small>At least 8 characters</small>}
        </label>
        {signingUp && (
          <>
            <div className="pair">
              <label>City<select name="city">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Diet
                <select name="diet">
                  <option value="veg">Vegetarian</option><option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option><option value="nonveg">Non-vegetarian</option>
                </select>
              </label>
            </div>
            <label>Delivery address<input name="address" autoComplete="street-address" required /></label>
            <fieldset>
              <legend>Allergies (choose any)</legend>
              {ALLERGENS.map((a) => (
                <label key={a} className="chip"><input type="checkbox" name="allergens" value={a} />{a.replace("_", " ")}</label>
              ))}
            </fieldset>
            <label>Usual budget per order (₹)<input name="budget" type="number" min={1} defaultValue={500} required /></label>
          </>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait…" : signingUp ? "Create account" : "Log in"}</button>
        <button type="button" className="link" onClick={() => { setSigningUp(!signingUp); setError(""); }}>
          {signingUp ? "I already have an account" : "New here? Create an account"}
        </button>
      </form>
    </div>
  );
}
