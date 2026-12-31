"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function SearchBar({
  initialQuery = "",
  placeholder = "Search sermons, speakers, topics, Bible references",
  className = "",
}: {
  initialQuery?: string;
  placeholder?: string;
  className?: string;
}) {
  const [q, setQ] = React.useState(initialQuery);
  const router = useRouter();

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/discover?q=${encodeURIComponent(q.trim())}` : "/discover");
      }}
      className={`relative ${className}`}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
      <input
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label="Search sermons"
        className="h-12 w-full rounded-2xl border border-line bg-card pl-11 pr-4 text-sm text-ink shadow-sm placeholder:text-muted focus:outline-[3px] focus:outline-gold"
      />
    </form>
  );
}
