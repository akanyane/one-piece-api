import {
  ArrowUpRight,
  Bot,
  Database,
  Gamepad2,
  Globe,
  type LucideIcon,
  Plus,
  Shapes,
  Smartphone,
} from "lucide-react";

import { InteractiveCard } from "@/components/fx/interactive-card";
import { Reveal } from "@/components/fx/reveal";
import {
  SHOWCASE,
  SHOWCASE_SUBMIT_URL,
  type ShowcaseKind,
  type ShowcaseProject,
} from "@/lib/showcase";
import { cn } from "@/lib/utils";

const KIND: Record<ShowcaseKind, { label: string; icon: LucideIcon }> = {
  game: { label: "Game", icon: Gamepad2 },
  site: { label: "Website", icon: Globe },
  bot: { label: "Bot", icon: Bot },
  app: { label: "App", icon: Smartphone },
  data: { label: "Data", icon: Database },
  other: { label: "Project", icon: Shapes },
};

/** The host, for the card's small address line. */
function host(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Projects built on the API, plus an open berth inviting the next one. Listing
 * is opt-in through a GitHub issue form, so the section also works empty.
 */
export function ShowcaseSection({
  projects = SHOWCASE,
}: {
  projects?: ShowcaseProject[];
}) {
  const empty = projects.length === 0;
  return (
    <section className="mx-auto mt-20 max-w-6xl px-4 pb-24 md:mt-28 md:px-8">
      <Reveal>
        <p className="font-display text-[0.7rem] font-medium tracking-[0.28em] text-primary uppercase">
          Grand Line · Showcase
        </p>
        <h2 className="mt-2 max-w-xl font-display text-3xl font-medium tracking-tight text-balance md:text-4xl">
          Built on the Grand Line
        </h2>
        <p className="mt-3 max-w-xl text-sm/relaxed text-muted-foreground">
          Games, bots and sites crews have built with the API. Made something?
          Open a short form on GitHub and it can sail in here too.
        </p>
      </Reveal>

      <ul
        className={cn(
          "mt-10 grid gap-4",
          empty ? "max-w-2xl" : "sm:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {projects.map((p, i) => {
          const { label, icon: Icon } = KIND[p.kind];
          return (
            <li key={p.url}>
              <Reveal className="h-full" index={i}>
                <InteractiveCard className="h-full rounded-2xl" tilt={4}>
                  <a
                    className="group flex h-full flex-col gap-5 rounded-2xl border border-border/80 bg-card/90 p-6 shadow-sm backdrop-blur-md transition-[border-color,box-shadow] duration-300 hover:border-primary/40 hover:shadow-xl hover:shadow-foreground/10"
                    href={p.url}
                    rel="noopener"
                    target="_blank"
                  >
                    <div className="flex items-start justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[0.7rem] font-medium text-primary">
                        <Icon aria-hidden className="size-3.5" />
                        {label}
                      </span>
                      <ArrowUpRight
                        aria-hidden
                        className="size-5 text-muted-foreground transition-[transform,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                      />
                    </div>
                    <div className="mt-auto">
                      <h3 className="font-display text-xl font-medium tracking-tight">
                        {p.name}
                      </h3>
                      <p className="mt-1.5 text-sm/relaxed text-muted-foreground">
                        {p.description}
                      </p>
                      <p className="mt-3 font-mono text-[0.7rem] text-muted-foreground/80">
                        {host(p.url)}
                      </p>
                    </div>
                  </a>
                </InteractiveCard>
              </Reveal>
            </li>
          );
        })}

        <li>
          <Reveal className="h-full" index={projects.length}>
            <a
              className="group flex h-full items-center gap-5 rounded-2xl border-2 border-dashed border-border p-6 text-muted-foreground transition-[border-color,color,background-color] duration-300 hover:border-primary/60 hover:bg-primary/5 hover:text-foreground"
              href={SHOWCASE_SUBMIT_URL}
              rel="noopener"
              target="_blank"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-dashed border-current transition-transform duration-500 group-hover:rotate-90">
                <Plus aria-hidden className="size-5" />
              </span>
              <span>
                <span className="block font-display text-lg font-medium tracking-tight text-foreground">
                  {empty ? "Be the first ship listed" : "Your project here"}
                </span>
                <span className="mt-0.5 block text-sm/relaxed">
                  Built something with the API? Ask to be listed on GitHub.
                </span>
              </span>
            </a>
          </Reveal>
        </li>
      </ul>
    </section>
  );
}
