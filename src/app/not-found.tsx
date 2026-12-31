import Link from "next/link";

export default function NotFound() {
  return (
    <div className="sv-container py-24 text-center">
      <div className="sv-gold-rule mx-auto" />
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-gold">404</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">This message could not be found</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">
        It may have been moved or is no longer published. There are many more messages waiting for you.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/discover" className="rounded-xl bg-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-hover">Discover sermons</Link>
        <Link href="/" className="rounded-xl border border-line bg-card px-5 py-2.5 text-sm font-semibold text-ink">Go home</Link>
      </div>
    </div>
  );
}
