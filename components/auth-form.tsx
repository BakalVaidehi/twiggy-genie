"use client";
import { useState } from "react";

const CITIES = ["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune"];
const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"];

export function AuthForm({ onToken }: { onToken: (token: string) => void }) {
  const [signingUp, setSigningUp] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const body = signingUp
      ? { ...Object.fromEntries(f), budget: Number(f.get("budget")), allergens: f.getAll("allergens") }
      : { email: f.get("email"), password: f.get("password") };
    const res = await fetch(`/api/auth/${signingUp ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return onToken(data.token);
    setError(Array.isArray(data.error) ? "Check the form: some fields are not valid." : data.error ?? "Something went wrong.");
  }

  return (
    <form className="auth" onSubmit={submit}>
      <h1>Twiggy Genie</h1>
      <p>{signingUp ? "Tell Genie what you can eat." : "Log in to order."}</p>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password (8 or more characters)<input name="password" type="password" minLength={8} required /></label>
      {signingUp && (
        <>
          <label>City<select name="city">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Delivery address<input name="address" required /></label>
          <label>Diet
            <select name="diet">
              <option value="veg">Vegetarian</option><option value="jain">Jain</option>
              <option value="eggetarian">Eggetarian</option><option value="nonveg">Non-vegetarian</option>
            </select>
          </label>
          <fieldset>
            <legend>Allergies</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="check"><input type="checkbox" name="allergens" value={a} />{a.replace("_", " ")}</label>
            ))}
          </fieldset>
          <label>Usual budget (₹)<input name="budget" type="number" min={1} defaultValue={500} required /></label>
        </>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary">{signingUp ? "Create account" : "Log in"}</button>
      <button type="button" className="link" onClick={() => { setSigningUp(!signingUp); setError(""); }}>
        {signingUp ? "I already have an account" : "Create an account"}
      </button>
    </form>
  );
}
