import { ArrowUpRight, Check, Volume2 } from "lucide-react";
import Link from "next/link";

import { InteractiveCard } from "@/components/fx/interactive-card";
import { Glare } from "@/components/releases/release-cards";
import { cn } from "@/lib/utils";
import { LEVELS, THEMES, type VocabularyWord } from "@/lib/vocabulary";

export function SpeakButton({
  word,
  speak,
}: {
  word: VocabularyWord;
  speak: (kana: string) => void;
}) {
  return (
    <button
      aria-label={`Listen to ${word.romaji}`}
      className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 text-[#dbe6ee] transition-colors outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9fd0e6]"
      onClick={() => speak(word.kana)}
      type="button"
    >
      <Volume2 aria-hidden className="size-4" />
    </button>
  );
}

/** Theme and level, carved small along the top edge of the stone. */
export function StoneLabel({ word }: { word: VocabularyWord }) {
  return (
    <p className="font-mono text-[0.6rem] tracking-[0.16em] text-[#a9bdca] uppercase">
      {THEMES.find((t) => t.id === word.theme)?.label} ·{" "}
      {LEVELS.find((l) => l.id === word.level)?.label}
    </p>
  );
}

/** Link to where the word appears on the site. */
export function WordLink({ word }: { word: VocabularyWord }) {
  if (!word.link) return null;
  return (
    <Link
      className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-[#9fd0e6] underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9fd0e6]"
      href={word.link.href}
      // Dozens on screen at once: prefetching them all would render each page.
      prefetch={false}
    >
      {word.link.label}
      <ArrowUpRight aria-hidden className="size-3" />
    </Link>
  );
}

/** A word carved in a block of Poneglyph stone. */
export function PoneglyphCard({
  word,
  known,
  onKnownChange,
  speak,
}: {
  word: VocabularyWord;
  known: boolean;
  onKnownChange: (known: boolean) => void;
  speak: ((kana: string) => void) | null;
}) {
  return (
    <InteractiveCard spotlight={false} tilt={4}>
      <article className="poneglyph relative flex h-full flex-col gap-3 p-5">
        <div className="relative z-10 flex items-start justify-between gap-3">
          <StoneLabel word={word} />
          {speak ? <SpeakButton speak={speak} word={word} /> : null}
        </div>
        <div className="relative">
          <h2
            className="carved font-kana text-[2.4rem] leading-tight break-keep"
            lang="ja"
          >
            {word.word}
          </h2>
          <p className="mt-1 text-sm text-[#c3d2dc]">
            <span lang="ja">{word.kana}</span>
            <span aria-hidden> · </span>
            <span className="italic">{word.romaji}</span>
          </p>
        </div>
        <p className="relative text-base font-medium text-[#f2f6f8]">
          {word.meaning}
        </p>
        <p className="relative text-xs/relaxed text-[#b7c8d3]">{word.note}</p>
        <div className="relative z-10 mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <WordLink word={word} />
          <button
            aria-pressed={known}
            className={cn(
              "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#9fd0e6]",
              known
                ? "border-[#9fd0e6] bg-[#9fd0e6] text-[#12212b]"
                : "border-white/20 text-[#dbe6ee] hover:bg-white/10",
            )}
            onClick={() => onKnownChange(!known)}
            type="button"
          >
            <Check aria-hidden className="size-3.5" />
            {known ? "Known" : "Mark as known"}
          </button>
        </div>
        <Glare />
      </article>
    </InteractiveCard>
  );
}
