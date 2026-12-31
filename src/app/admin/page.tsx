import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description: "Ministry publishing and moderation console for Sabbath Voice.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin" && user.role !== "super_admin") {
    return (
      <div className="sv-container py-20 text-center">
        <h1 className="sv-serif text-3xl font-bold text-ink">Access denied</h1>
        <p className="mt-3 text-muted">Your account does not have permission to access the ministry dashboard.</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-green px-5 py-2.5 text-sm font-semibold text-white">Return home</Link>
      </div>
    );
  }

  return <AdminDashboard role={user.role} name={user.name} />;
}
