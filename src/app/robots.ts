import type { MetadataRoute } from "next";

const appUrl = process.env.BETTER_AUTH_URL || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/library", "/api/", "/login", "/signup"],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
