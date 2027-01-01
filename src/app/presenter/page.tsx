import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PresenterDashboard } from "@/components/presenter/presenter-dashboard";

export const metadata: Metadata = {
  title: "Presenter dashboard",
  description: "Manage your sermons and submissions on Sabbath Voice.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PresenterPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/presenter");
  if (!user.isPresenter) {
    return (
      <div className="sv-container py-20 text-center">
        <h1 className="sv-serif text-3xl font-bold text-ink">Presenter access required</h1>
        <p className="mt-3 text-muted">Your account does not have presenter access. Ask an administrator to grant presenter privileges.</p>
        <Link href="/library" className="mt-6 inline-block rounded-xl bg-green px-5 py-2.5 text-sm font-semibold text-white">Go to library</Link>
      </div>
    );
  }
  return <PresenterDashboard name={user.name} />;
}
