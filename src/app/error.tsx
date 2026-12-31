"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[sabbath-voice] page error", error);
  }, [error]);

  return (
    <div className="sv-container py-24 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Something went wrong</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">We couldn&apos;t load this page</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">
        Please try again. If the problem continues, the ministry team will be aware and working on it.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <button type="button" onClick={reset} className="rounded-xl bg-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-hover">
          Try again
        </button>
        <Link href="/" className="rounded-xl border border-line bg-card px-5 py-2.5 text-sm font-semibold text-ink">
          Go home
        </Link>
      </div>
    </div>
  );
}
