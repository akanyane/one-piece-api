"use client";

import { NavigationMenu } from "@base-ui/react/navigation-menu";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { GithubIcon } from "@/components/icons/github";
import { SearchDialog } from "@/components/layout/search-dialog";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LogoMark } from "@/components/logo";
import { NAV_GROUPS, type NavItem, REPO_URL } from "@/lib/nav";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Desktop nav: one dropdown per group (World, Story, Developers). The trigger
 * of the group holding the current page is filled, like the old active pill.
 */
function GroupNav({ pathname }: { pathname: string }) {
  return (
    <NavigationMenu.Root>
      <NavigationMenu.List className="flex items-center gap-0.5">
        {NAV_GROUPS.map(({ title, items }) => {
          const current = items.some(({ href }) => isActive(pathname, href));
          return (
            <NavigationMenu.Item key={title}>
              <NavigationMenu.Trigger
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
                  current
                    ? "bg-primary text-primary-foreground shadow-[0_4px_14px_-4px_color-mix(in_oklch,var(--primary)_70%,transparent)]"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground data-popup-open:bg-accent data-popup-open:text-foreground",
                )}
              >
                {title}
                <NavigationMenu.Icon className="transition-transform duration-200 data-popup-open:rotate-180">
                  <ChevronDown aria-hidden className="size-3.5" />
                </NavigationMenu.Icon>
              </NavigationMenu.Trigger>
              <NavigationMenu.Content
                className={cn(
                  "w-[min(34rem,calc(100vw-2rem))] p-2 transition-[opacity,translate] duration-(--duration) ease-(--easing)",
                  "data-starting-style:opacity-0 data-ending-style:opacity-0",
                  "data-starting-style:data-[activation-direction=left]:-translate-x-1/4 data-starting-style:data-[activation-direction=right]:translate-x-1/4",
                  "data-ending-style:data-[activation-direction=left]:translate-x-1/4 data-ending-style:data-[activation-direction=right]:-translate-x-1/4",
                  items.length < 3 && "w-[min(19rem,calc(100vw-2rem))]",
                )}
              >
                <p className="px-3 pt-2 pb-1.5 text-[0.65rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
                  {title}
                </p>
                <ul
                  className={cn(
                    "grid gap-0.5",
                    items.length >= 3 && "sm:grid-cols-2",
                  )}
                >
                  {items.map((item) => (
                    <li key={item.href}>
                      <GroupLink
                        active={isActive(pathname, item.href)}
                        item={item}
                      />
                    </li>
                  ))}
                </ul>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>

      <NavigationMenu.Portal>
        {/* Portaled to <body>, outside the page's .surface-story wrapper:
            re-apply its tokens so the popup matches the site palette. */}
        <NavigationMenu.Positioner
          className="surface-story z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left,right,bottom] duration-(--duration) ease-(--easing) data-instant:transition-none"
          collisionPadding={16}
          sideOffset={10}
          style={{
            ["--duration" as string]: "0.3s",
            ["--easing" as string]: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <NavigationMenu.Popup className="relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-xl shadow-foreground/10 backdrop-blur-xl transition-[opacity,scale,width,height] duration-(--duration) ease-(--easing) data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <NavigationMenu.Viewport className="relative h-full w-full overflow-hidden" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}

function GroupLink({ item, active }: { item: NavItem; active: boolean }) {
  const { href, label, icon: Icon, blurb } = item;
  return (
    <NavigationMenu.Link
      active={active}
      className={cn(
        "group flex items-start gap-3 rounded-xl p-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-primary/10" : "hover:bg-accent",
      )}
      render={<Link href={href} />}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-transform duration-300 group-hover:-rotate-6",
          active
            ? "border-primary bg-primary text-primary-foreground"
            : "border-primary/20 bg-primary/10 text-primary",
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>
        <span className="block text-xs/relaxed text-muted-foreground">
          {blurb}
        </span>
      </span>
    </NavigationMenu.Link>
  );
}

/** Full-screen sheet for small screens, links stagger in. */
function MobileMenu({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          animate={{ opacity: 1 }}
          aria-label="Site menu"
          aria-modal="true"
          className="fixed inset-0 top-[60px] z-50 overflow-y-auto bg-background/95 backdrop-blur-xl md:hidden"
          exit={{ opacity: 0 }}
          id="mobile-menu"
          initial={{ opacity: 0 }}
          role="dialog"
          transition={{ duration: 0.2 }}
        >
          <nav className="mx-auto flex max-w-lg flex-col px-4 py-6">
            {NAV_GROUPS.map((group, g) => (
              <div className="mb-6" key={group.title}>
                <p className="mb-2 px-3 text-[0.7rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
                  {group.title}
                </p>
                <ul className="flex flex-col">
                  {group.items.map(({ href, label, icon: Icon, blurb }, i) => {
                    const active = isActive(pathname, href);
                    return (
                      <motion.li
                        animate={{ opacity: 1, x: 0 }}
                        initial={{ opacity: 0, x: -16 }}
                        key={href}
                        transition={{
                          delay:
                            (NAV_GROUPS.slice(0, g).reduce(
                              (n, prev) => n + prev.items.length,
                              0,
                            ) +
                              i) *
                            0.035,
                          ease: [0.22, 1, 0.36, 1],
                          duration: 0.4,
                        }}
                      >
                        <Link
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors",
                            active ? "bg-primary/10" : "hover:bg-accent",
                          )}
                          href={href}
                          onClick={onClose}
                        >
                          <span
                            className={cn(
                              "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-primary",
                            )}
                          >
                            <Icon aria-hidden className="size-4.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-display text-xl font-medium">
                              {label}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {blurb}
                            </span>
                          </span>
                        </Link>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <a
              className="mx-3 inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card py-3 text-sm font-medium"
              href={REPO_URL}
              rel="noreferrer"
              target="_blank"
            >
              <GithubIcon className="size-4" />
              View on GitHub
            </a>
          </nav>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * The one header every page shares: sticky, frosted once the page scrolls,
 * a reading-progress hairline, sliding active pill, ⌘K search and a
 * full-screen menu on small screens.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 40,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the sheet whenever the route changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if (
        (e.key === "k" && (e.metaKey || e.ctrlKey)) ||
        (e.key === "/" && !typing)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const solid = scrolled || menuOpen;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300",
          solid
            ? "border-border/60 bg-background/80 shadow-[0_8px_30px_-18px_color-mix(in_oklch,var(--foreground)_35%,transparent)] backdrop-blur-xl"
            : "border-transparent bg-transparent",
        )}
      >
        <div className="mx-auto flex h-[60px] min-w-0 max-w-6xl items-center gap-3 px-4 md:px-8">
          <Link
            aria-label="One Piece API — home"
            className="group flex shrink-0 items-center gap-2.5 rounded-full border border-border/80 bg-card/85 py-1 pr-3.5 pl-1 shadow-sm backdrop-blur-md transition-[transform,box-shadow] duration-300 hover:-translate-y-px hover:shadow-md"
            href="/"
          >
            <span className="transition-transform duration-500 group-hover:-rotate-12">
              <LogoMark />
            </span>
            <span className="font-display text-[0.75rem] font-semibold tracking-[0.2em] text-foreground uppercase">
              OP<span className="text-primary">·</span>API
            </span>
          </Link>

          <nav
            aria-label="Site sections"
            className="mx-auto hidden items-center rounded-full border border-border/80 bg-card/85 p-1 shadow-sm backdrop-blur-md md:flex"
          >
            <GroupNav pathname={pathname} />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
            <button
              aria-label="Search characters"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border/80 bg-card/85 px-2.5 text-sm text-muted-foreground shadow-sm backdrop-blur-md transition-colors hover:text-foreground sm:pr-1.5 sm:pl-3"
              onClick={() => setSearchOpen(true)}
              type="button"
            >
              <Search aria-hidden className="size-4" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded-md border border-border bg-muted px-1.5 font-mono text-[0.65rem] sm:inline">
                ⌘K
              </kbd>
            </button>
            <a
              aria-label="GitHub repository"
              className="hidden size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
              href={REPO_URL}
              rel="noreferrer"
              target="_blank"
            >
              <GithubIcon className="size-4" />
            </a>
            <ThemeToggle />
            <button
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-card/85 shadow-sm md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              type="button"
            >
              {menuOpen ? (
                <X aria-hidden className="size-4" />
              ) : (
                <Menu aria-hidden className="size-4" />
              )}
            </button>
          </div>
        </div>
        <motion.div
          aria-hidden
          className="absolute inset-x-0 bottom-[-1px] h-[2px] origin-left bg-linear-to-r from-primary via-[oklch(0.75_0.14_80)] to-[oklch(0.58_0.2_25)]"
          style={{ scaleX: progress, opacity: scrolled ? 1 : 0 }}
        />
      </header>
      <MobileMenu
        onClose={() => setMenuOpen(false)}
        open={menuOpen}
        pathname={pathname}
      />
      <SearchDialog onOpenChange={setSearchOpen} open={searchOpen} />
    </>
  );
}
