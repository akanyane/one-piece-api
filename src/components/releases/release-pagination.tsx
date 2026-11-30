import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

const PILL =
  "rounded-full px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5";

/** Page n of N, results per page, and previous/next links for a release catalog. */
export function ReleasePagination({
  page,
  limit,
  limits,
  count,
  resultCount,
  noun: [singular, plural],
  href,
}: {
  page: number;
  limit: number;
  limits: readonly number[];
  count: number;
  resultCount: number;
  noun: [string, string];
  href: (page: number, limit: number) => string;
}) {
  const totalPages = Math.max(1, Math.ceil(count / limit));
  const pager = [
    { label: "Previous", target: page - 1, enabled: page > 1, prev: true },
    {
      label: "Next",
      target: page + 1,
      enabled: page < totalPages,
      prev: false,
    },
  ];

  return (
    <nav
      aria-label={`${plural} pagination`}
      className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-card/60 p-4 backdrop-blur-md md:flex-row md:items-center md:justify-between md:p-5"
    >
      <p className="text-center text-sm text-muted-foreground md:text-left">
        <span className="font-medium text-foreground">
          Page {page} of {totalPages}
        </span>
        {resultCount > 0 ? (
          <>
            {" "}
            · showing{" "}
            <span className="font-medium text-foreground">{resultCount}</span>{" "}
            {resultCount === 1 ? singular : plural} of{" "}
            <span className="font-medium text-foreground">
              {count.toLocaleString("en-US")}
            </span>
          </>
        ) : (
          <> · no results</>
        )}
      </p>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        {limits.length > 1 ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="sr-only">Results per page</span>
            {limits.map((l) => (
              <Button
                className={PILL}
                key={l}
                nativeButton={false}
                render={<Link href={href(1, l)} />}
                size="sm"
                variant={l === limit ? "default" : "outline"}
              >
                {l} per page
              </Button>
            ))}
          </div>
        ) : null}

        <div className="flex justify-center gap-2 border-t border-border/60 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
          {pager.map(({ label, target, enabled, prev }) => {
            const content = (
              <>
                {prev ? <ChevronLeft data-icon="inline-start" /> : null}
                {label}
                {prev ? null : <ChevronRight data-icon="inline-end" />}
              </>
            );
            return enabled ? (
              <Button
                className={PILL}
                key={label}
                nativeButton={false}
                render={<Link href={href(target, limit)} />}
                size="sm"
                variant="outline"
              >
                {content}
              </Button>
            ) : (
              <Button
                className={PILL}
                disabled
                key={label}
                size="sm"
                variant="outline"
              >
                {content}
              </Button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
