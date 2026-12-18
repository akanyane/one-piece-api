"use client";

import { Search } from "lucide-react";
import { useState } from "react";

import { PoneglyphCard } from "@/components/vocabulary/poneglyph-card";
import { Practice } from "@/components/vocabulary/practice";
import {
  useKnownWords,
  useSpeak,
} from "@/components/vocabulary/use-vocabulary";
import { cn } from "@/lib/utils";
import {
  filterWords,
  LEVELS,
  THEMES,
  VOCABULARY,
  type VocabularyLevel,
  type VocabularyTheme,
  type VocabularyWord,
} from "@/lib/vocabulary";

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string; kanji?: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-1.5">
      <legend className="sr-only">{label}</legend>
      {[{ id: undefined, label: "All", kanji: undefined }, ...options].map(
        (o) => (
          <button
            aria-pressed={value === o.id}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              value === o.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/80 bg-card/85 text-muted-foreground hover:text-foreground",
            )}
            key={o.id ?? "all"}
            onClick={() => onChange(o.id)}
            type="button"
          >
            {o.kanji ? (
              <span aria-hidden className="font-kana mr-1.5" lang="ja">
                {o.kanji}
              </span>
            ) : null}
            {o.label}
          </button>
        ),
      )}
    </fieldset>
  );
}

export function VocabularyExplorer() {
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState<VocabularyTheme>();
  const [level, setLevel] = useState<VocabularyLevel>();
  const [deck, setDeck] = useState<VocabularyWord[] | null>(null);
  const { known, setKnown, reset } = useKnownWords();
  const speak = useSpeak();

  if (deck) {
    return (
      <Practice
        deck={deck}
        onExit={() => setDeck(null)}
        onKnownChange={setKnown}
        speak={speak}
      />
    );
  }

  const words = filterWords(VOCABULARY, { q, theme, level });
  const toLearn = words.filter((w) => !known.has(w.word));
  // Everything here is known already: practise it all again.
  const next = toLearn.length > 0 ? toLearn : words;

  return (
    <>
      <div className="mb-8 flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <search className="relative w-full sm:max-w-sm">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              aria-label="Search words"
              className="h-10 w-full rounded-full border border-border/80 bg-card/85 pr-4 pl-10 text-base shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search in Japanese, romaji or English…"
              type="search"
              value={q}
            />
          </search>
          <button
            className="h-10 shrink-0 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            disabled={next.length === 0}
            onClick={() => setDeck(shuffle(next))}
            type="button"
          >
            Practice {next.length} {next.length === 1 ? "word" : "words"}
          </button>
        </div>
        <Pills
          label="Theme"
          onChange={setTheme}
          options={THEMES}
          value={theme}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pills
            label="Level"
            onChange={setLevel}
            options={LEVELS}
            value={level}
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            {known.size} of {VOCABULARY.length} known
            {known.size > 0 ? (
              <button
                className="ml-3 rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  if (window.confirm("Clear your saved progress?")) reset();
                }}
                type="button"
              >
                Reset
              </button>
            ) : null}
          </p>
        </div>
      </div>

      {words.length === 0 ? (
        <p className="rounded-2xl border border-border/70 bg-card/85 p-8 text-center text-sm text-muted-foreground">
          No words match. Try another search or filter.
        </p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {words.map((word) => (
            <li key={word.word}>
              <PoneglyphCard
                known={known.has(word.word)}
                onKnownChange={(value) => setKnown(word.word, value)}
                speak={speak}
                word={word}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
