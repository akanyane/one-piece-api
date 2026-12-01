import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Catalog filters, search and paging (`/characters?race=…&haki=…`)
      // multiply into endless URL variants that crawlers walk one by one,
      // burning the Vercel request quota. Each catalog's first page and every
      // detail page in the sitemap stay crawlable.
      disallow: ["/api", "/*?"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
