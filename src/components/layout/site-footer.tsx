import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-card pb-28 pt-12">
      <div className="sv-container grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/favicon.svg" alt="" width={44} height={44} className="h-11 w-11 rounded-xl" />
            <div>
              <p className="sv-serif text-xl font-bold text-ink">Sabbath Voice</p>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">The Word. The Message. The Voice.</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted">
            A growing digital archive of Seventh-day Adventist sermons, Sabbath School lessons and ministry audio — rooted in Zimbabwe, shared with the world.
          </p>
          <p className="mt-3 text-xs text-muted">English · chiShona · isiNdebele</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/discover" className="hover:text-green">Discover sermons</Link></li>
            <li><Link href="/series" className="hover:text-green">Sermon series</Link></li>
            <li><Link href="/presenters" className="hover:text-green">Presenters</Link></li>
            <li><Link href="/churches" className="hover:text-green">Churches</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink">Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/library" className="hover:text-green">My library</Link></li>
            <li><Link href="/signup" className="hover:text-green">Create an account</Link></li>
            <li><Link href="/about" className="hover:text-green">About & photo credits</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ink">For ministries</h3>
          <p className="mt-3 text-sm text-muted">
            Churches, pastors, evangelists and Bible teachers can publish and organize their teaching archive through the administration console.
          </p>
          <Link href="/admin" className="mt-3 inline-block text-sm font-semibold text-green hover:underline">Ministry dashboard →</Link>
        </div>
      </div>
      <div className="sv-container mt-10 flex flex-col items-start justify-between gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row">
        <p>
          © {new Date().getFullYear()} Sabbath Voice · Developed by Blessed Saunyama —{" "}
          <a href="https://saunyamabt.dev" target="_blank" rel="noopener noreferrer" className="font-semibold text-gold hover:underline">
            saunyamabt.dev
          </a>
        </p>
        <p>Built for the body of Christ in Zimbabwe and beyond.</p>
      </div>
    </footer>
  );
}
