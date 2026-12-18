"use client";

import { useEffect, useRef, useState } from "react";

import {
  SpeakButton,
  StoneLabel,
  WordLink,
} from "@/components/vocabulary/poneglyph-card";
import type { VocabularyWord } from "@/lib/vocabulary";

const ACTION =
  "inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARY = `${ACTION} border-primary bg-primary text-primary-foreground hover:bg-primary/85`;
const SECONDARY = `${ACTION} border-border bg-card text-foreground hover:bg-accent`;

/**
 * One word at a time: think of the meaning, turn the stone, say if you knew
 * it. Words you missed go back to the end of the deck until you get them.
 */
export function Practice({
  deck,
  speak,
  onKnownChange,
  onExit,
}: {
  deck: VocabularyWord[];
  speak: ((kana: string) => void) | null;
  onKnownChange: (word: string, known: boolean) => void;
  onExit: () => void;
}) {
  const [queue, setQueue] = useState(deck);
  const [revealed, setRevealed] = useState(false);
  const main = useRef<HTMLButtonElement>(null);
  const word: VocabularyWord | undefined = queue[0];
  const done = deck.length - queue.length;

  // Keep the keyboard on the main action as cards turn over.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refocus per step
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
  }, [queue, revealed]);

  if (!word) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-border/70 bg-card/85 p-10 text-center">
        <p className="font-kana text-4xl text-primary" lang="ja">
          完
        </p>
        <p className="text-foreground">
          You got through all {deck.length}{" "}
          {deck.length === 1 ? "word" : "words"}.
        </p>
        <button className={PRIMARY} onClick={onExit} ref={main} type="button">
          Back to the list
        </button>
      </div>
    );
  }

  // Below the guard on purpose: React Compiler reads `word.word` here on render.
  const answer = (knew: boolean) => {
    onKnownChange(word.word, knew);
    setRevealed(false);
    setQueue(([first, ...rest]) => (knew ? rest : [...rest, first]));
  };

  return (
    <section aria-label="Practice" className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-4">
        <div
          aria-label="Words finished"
          aria-valuemax={deck.length}
          aria-valuemin={0}
          aria-valuenow={done}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-border"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${(done / deck.length) * 100}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {done} / {deck.length}
        </span>
        <button
          className="rounded-sm text-xs font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onExit}
          type="button"
        >
          Stop
        </button>
      </div>

      <div className="poneglyph relative flex min-h-[24rem] flex-col p-6 sm:p-8">
        <div className="relative z-10 flex min-h-9 items-start justify-between gap-3">
          <StoneLabel word={word} />
          {/* The sound gives the reading away, so only after the answer. */}
          {speak && revealed ? <SpeakButton speak={speak} word={word} /> : null}
        </div>
        <div
          aria-live="polite"
          className="relative flex flex-1 flex-col items-center justify-center gap-3 text-center"
        >
          <p
            className="carved font-kana text-[clamp(2.8rem,14vw,5rem)] leading-tight break-keep"
            lang="ja"
          >
            {word.word}
          </p>
          {revealed ? (
            <>
              <p className="text-base text-[#c3d2dc]">
                <span lang="ja">{word.kana}</span>
                <span aria-hidden> · </span>
                <span className="italic">{word.romaji}</span>
              </p>
              <p className="text-xl font-medium text-[#f2f6f8]">
                {word.meaning}
              </p>
              <p className="max-w-sm text-sm/relaxed text-[#b7c8d3]">
                {word.note}
              </p>
              <WordLink word={word} />
            </>
          ) : (
            <p className="text-sm text-[#b7c8d3]">What does it mean?</p>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {revealed ? (
          <>
            <button
              className={SECONDARY}
              onClick={() => answer(false)}
              type="button"
            >
              Still learning
            </button>
            <button
              className={PRIMARY}
              key="knew"
              onClick={() => answer(true)}
              ref={main}
              type="button"
            >
              I knew it
            </button>
          </>
        ) : (
          <button
            className={PRIMARY}
            key="reveal"
            onClick={() => setRevealed(true)}
            ref={main}
            type="button"
          >
            Show answer
          </button>
        )}
      </div>
    </section>
  );
}
