import { REPO_URL } from "@/lib/nav";

export type ShowcaseKind = "game" | "site" | "bot" | "app" | "data" | "other";

export type ShowcaseProject = {
  name: string;
  url: string;
  /** One sentence, in English. */
  description: string;
  kind: ShowcaseKind;
};

/**
 * Projects built on the API, listed on the home page. Opt-in only: each one
 * comes from a "Showcase my project" issue its maintainer opened, reviewed by
 * hand (public page, no sign-in or paywall, appropriate content).
 */
export const SHOWCASE: ShowcaseProject[] = [];

/** Opens the issue form a maintainer fills in to get listed. */
export const SHOWCASE_SUBMIT_URL = `${REPO_URL}/issues/new?template=showcase.yml`;
