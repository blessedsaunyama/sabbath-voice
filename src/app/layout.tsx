import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { PlayerProvider } from "@/components/player/player-provider";
import { PlayerBar } from "@/components/player/player-bar";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

const appUrl = process.env.BETTER_AUTH_URL || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "Sabbath Voice — The Word. The Message. The Voice.", template: "%s | Sabbath Voice" },
  description:
    "A digital archive of Christian sermons, Sabbath School studies and ministry audio from Zimbabwe and beyond. Listen freely, anywhere.",
  applicationName: "Sabbath Voice",
  authors: [{ name: "Blessed Saunyama" }],
  keywords: ["sermons", "Sabbath Voice", "Seventh-day Adventist", "Zimbabwe", "Shona", "Christian audio", "Sabbath School"],
  openGraph: {
    type: "website",
    siteName: "Sabbath Voice",
    title: "Sabbath Voice — The Word. The Message. The Voice.",
    description: "Listen to sermons, Sabbath School lessons and ministry audio in English and Shona.",
    url: appUrl,
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Sabbath Voice" },
  icons: {
    icon: [{ url: "/icons/icon-192.png" }, { url: "/icons/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#18233E" },
    { media: "(prefers-color-scheme: dark)", color: "#141722" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,500;7..72,700&family=Figtree:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="pb-24">
        <PlayerProvider authenticated={Boolean(user)}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-white">
            Skip to content
          </a>
          <SiteHeader user={user ? { name: user.name, email: user.email, role: user.role, isPresenter: user.isPresenter, image: user.image } : null} />
          <main id="main" className="min-h-[50vh]">{children}</main>
          <SiteFooter />
          <PlayerBar />
        </PlayerProvider>
      </body>
    </html>
  );
}
