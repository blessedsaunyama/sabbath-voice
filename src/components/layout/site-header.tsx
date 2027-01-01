"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Library, LogOut, Menu, Shield, User as UserIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { PwaInstall } from "@/components/pwa-install";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/db/schema";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/discover", label: "Discover" },
  { href: "/series", label: "Series" },
  { href: "/presenters", label: "Presenters" },
  { href: "/churches", label: "Churches" },
  { href: "/about", label: "About" },
];

export function SiteHeader({
  user,
}: {
  user: { name: string; email: string; role: UserRole; isPresenter?: boolean; image?: string | null } | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const canAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isPresenter = Boolean(user?.isPresenter);

  async function handleSignOut() {
    await signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
      <div className="sv-container flex h-16 items-center gap-3">
        <Link href="/" className="flex min-w-0 shrink items-center gap-2.5" aria-label="Sabbath Voice home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/favicon.svg" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl shadow-sm" />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="sv-serif truncate text-base font-bold tracking-tight text-ink sm:text-lg">Sabbath Voice</span>
            <span className="hidden truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-gold xl:block">The Word · The Message · The Voice</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="ml-1 hidden shrink-0 items-center gap-0.5 lg:flex xl:gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors xl:px-3",
                pathname === item.href ? "bg-chip text-ink" : "text-muted hover:bg-chip hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <PwaInstall />
          <ThemeToggle />
          {user ? (
            <div className="hidden items-center gap-1.5 md:flex">
              <Button asChild variant="ghost" size="sm">
                <Link href="/library"><Library className="h-4 w-4" /> Library</Link>
              </Button>
              {isPresenter && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/presenter">Presenter</Link>
                </Button>
              )}
              {canAdmin && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin"><Shield className="h-4 w-4" /> Admin</Link>
                </Button>
              )}
              <Button asChild variant="outline" size="sm">
                <Link href="/library/profile"><UserIcon className="h-4 w-4" /> {user.name.split(" ")[0]}</Link>
              </Button>
              <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
              <Button asChild size="sm"><Link href="/signup">Join free</Link></Button>
            </div>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav aria-label="Mobile" className="border-t border-line bg-card lg:hidden">
          <div className="sv-container flex flex-col gap-1 py-3">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} onNavigate={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip">
                {item.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/library" onNavigate={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip">My Library</Link>
                {isPresenter && <Link href="/presenter" onNavigate={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip">Presenter Dashboard</Link>}
                {canAdmin && <Link href="/admin" onNavigate={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip">Admin Dashboard</Link>}
                <Link href="/library/profile" onNavigate={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-chip">Profile · {user.name}</Link>
                <button type="button" onClick={handleSignOut} className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-chip">Sign out</button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline" className="flex-1"><Link href="/login">Sign in</Link></Button>
                <Button asChild className="flex-1"><Link href="/signup">Join free</Link></Button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
