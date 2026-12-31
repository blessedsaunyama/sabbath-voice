import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Globe2, HeartHandshake, Mic2 } from "lucide-react";

export const metadata: Metadata = {
  title: "About & attribution",
  description: "About Sabbath Voice, its Zimbabwean Adventist mission, developer credit, and photography attribution.",
};

const CREDITS = [
  { file: "/images/hero-matobo-view.jpg", subject: "Matobo Hills, Zimbabwe", author: "Digr", license: "CC BY-SA 3.0", source: "Wikimedia Commons" },
  { file: "/images/cover-bible-study.jpg", subject: "Open Bible at Psalm 143", author: "Aaron Burden", license: "CC0", source: "Unsplash via Wikimedia Commons" },
  { file: "/images/cover-bible-pen.jpg", subject: "Open Bible with pen", author: "Ryk Neethling", license: "CC BY 2.0", source: "Wikimedia Commons" },
  { file: "/images/cover-worship.jpg", subject: "Church ladies singing, Zimbabwe", author: "Hope A Ncube", license: "CC BY-SA 4.0", source: "Wikimedia Commons" },
  { file: "/images/cover-pulpit.jpg", subject: "Christmas Carol choir singing", author: "Mawakhiwe", license: "CC BY-SA 4.0", source: "Wikimedia Commons" },
  { file: "/images/cover-sabbath-sunset.jpg", subject: "Sunrise, Matobo Zimbabwe", author: "Macvivo", license: "CC BY-SA 3.0", source: "Wikimedia Commons" },
  { file: "/images/cover-baptism.jpg", subject: "Seventh-day Adventist baptism", author: "ABEREZACHARY", license: "CC BY-SA 4.0", source: "Wikimedia Commons" },
  { file: "/images/cover-adventist-sabbath.jpg", subject: "Zambian SDA Big Sabbath", author: "Icem4k", license: "CC BY-SA 4.0", source: "Wikimedia Commons" },
  { file: "/images/cover-victoria-falls.jpg", subject: "Victoria Falls, Zimbabwe", author: "lumoplank", license: "CC0", source: "Wikimedia Commons" },
];

export default function AboutPage() {
  return (
    <div className="sv-container max-w-4xl space-y-12 py-10">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-navy text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/cover-victoria-falls.jpg" alt="Victoria Falls, Zimbabwe" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-transparent" />
        <div className="relative p-8 sm:p-12">
          <div className="sv-gold-rule" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-amber">About the ministry</p>
          <h1 className="sv-serif mt-2 text-3xl font-bold sm:text-4xl">The Word. The Message. The Voice.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
            Sabbath Voice is a digital sermon archive and audio ministry platform built for the Seventh-day Adventist community in Zimbabwe. It brings together the voices of pastors, evangelists, elders and Bible teachers so that every Sabbath message can be heard again — at home, on the road, or shared with a neighbour.
          </p>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: BookOpen, title: "Rooted in Scripture", text: "Messages are organized by Bible reference, category and series so the Word stays central." },
          { icon: Mic2, title: "Local voices", text: "English, chiShona and isiNdebele sermons from Zimbabwean pulpits, revivals and Sabbath Schools." },
          { icon: Globe2, title: "Built to travel", text: "An installable offline-friendly web app that continues listening across every device." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="sv-card p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-chip text-green"><Icon className="h-5 w-5" /></span>
            <h2 className="sv-serif mt-4 text-lg font-bold text-ink">{title}</h2>
            <p className="mt-2 text-sm text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="sv-card p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-gold"><HeartHandshake className="h-4 w-4" /> Developer</p>
        <h2 className="sv-serif mt-3 text-2xl font-bold text-ink">Crafted by Blessed Saunyama</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Sabbath Voice was designed and developed by Blessed Saunyama as a service to the body of Christ. More work, writing and projects can be found at the developer portfolio.
        </p>
        <a
          href="https://saunyamabt.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-hover"
        >
          Visit saunyamabt.dev <ArrowUpRight className="h-4 w-4" />
        </a>
      </section>

      <section>
        <h2 className="sv-serif text-2xl font-bold text-ink">Photography & attribution</h2>
        <p className="mt-2 text-sm text-muted">
          Photography on this site comes from Wikimedia Commons and Unsplash under open licences. The custom Sabbath Voice mark is original artwork.
        </p>
        <div className="sv-card mt-5 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-chip/60 text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-3">Image</th><th className="p-3">Author</th><th className="p-3">Licence</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {CREDITS.map((c) => (
                <tr key={c.file}>
                  <td className="p-3">
                    <p className="font-semibold text-ink">{c.subject}</p>
                    <p className="text-xs text-muted">{c.source}</p>
                  </td>
                  <td className="p-3 text-muted">{c.author}</td>
                  <td className="p-3 text-muted">{c.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="text-center">
        <Link href="/discover" className="rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-white hover:opacity-90">Browse sermons</Link>
      </div>
    </div>
  );
}
