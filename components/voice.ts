"use client";
import { useEffect, useRef, useState } from "react";

// The browser's speech recognition is not in TypeScript's DOM types.
type Recognition = {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const engine = () =>
  typeof window === "undefined" ? undefined
    : (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;

/** Push to talk. One press records one sentence and hands the text to onText. */
export function useVoice(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const active = useRef<Recognition | null>(null);

  useEffect(() => () => {
    if (active.current) active.current.onend = null; // never send after leaving the page
    active.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

  function toggle() {
    if (listening) return active.current?.stop();
    const Engine = engine();
    if (!Engine) return;
    window.speechSynthesis?.cancel(); // so the microphone does not hear Genie
    const r = new Engine();
    r.lang = "en-IN";
    // Some browsers report every partial phrase ("some", "something", …). Keep only the
    // newest and send it once, when recording ends.
    let heard = "";
    r.onresult = (e) => { heard = e.results[e.results.length - 1][0].transcript; };
    r.onerror = (e) => setProblem(
      e.error === "not-allowed" ? "Allow microphone access to use voice." : "I didn’t catch that. Try again.",
    );
    r.onend = () => {
      setListening(false);
      if (heard.trim()) onText(heard.trim());
      heard = "";
    };
    active.current = r;
    setProblem("");
    setListening(true);
    r.start();
  }

  return { supported: Boolean(engine()), listening, problem, toggle };
}

export function speak(text: string) {
  if (!window.speechSynthesis) return;
  const words = new SpeechSynthesisUtterance(text.replaceAll("**", "").replaceAll("₹", "rupees "));
  words.lang = "en-IN";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(words);
}
