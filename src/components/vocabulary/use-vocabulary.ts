"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { parseKnown } from "@/lib/vocabulary";

const KEY = "vocabulary-known";
const CHANGED = "vocabulary-known-changed";

// Used when the browser blocks storage, so practice still works for the visit.
let memory: string | null = null;

function read(): string | null {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function write(known: Set<string>) {
  memory = JSON.stringify([...known]);
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // Storage is blocked or full; `memory` keeps it for this visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Words marked as known, kept in this browser only. */
export function useKnownWords() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const known = useMemo(() => parseKnown(raw), [raw]);
  const setKnown = useCallback((word: string, value: boolean) => {
    const next = parseKnown(read());
    if (value) next.add(word);
    else next.delete(word);
    write(next);
  }, []);
  const reset = useCallback(() => write(new Set()), []);
  return { known, setKnown, reset };
}

const japaneseVoice = () =>
  "speechSynthesis" in window
    ? window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ja"))
    : undefined;

function subscribeVoices(onChange: () => void) {
  if (!("speechSynthesis" in window)) return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", onChange);
  return () =>
    window.speechSynthesis.removeEventListener("voiceschanged", onChange);
}

/** Reads kana aloud, or null when the device has no Japanese voice. */
export function useSpeak(): ((kana: string) => void) | null {
  const available = useSyncExternalStore(
    subscribeVoices,
    () => japaneseVoice() !== undefined,
    () => false,
  );
  const speak = useCallback((kana: string) => {
    const voice = japaneseVoice();
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(kana);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, []);
  return available ? speak : null;
}
