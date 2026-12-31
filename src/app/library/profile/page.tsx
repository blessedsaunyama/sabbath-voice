import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SignOutButton } from "@/components/library/sign-out-button";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/library/profile");

  return (
    <div className="sv-container max-w-2xl py-10">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Account</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">Profile</h1>
      <div className="sv-card mt-6 p-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Name</dt><dd className="mt-1 font-semibold text-ink">{user.name}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Email</dt><dd className="mt-1 font-semibold text-ink">{user.email}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Role</dt><dd className="mt-1 capitalize text-ink">{user.role.replace("_", " ")}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Member since</dt><dd className="mt-1 text-ink">{formatDate(user.createdAt)}</dd></div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
          <Link href="/library" className="rounded-xl bg-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-hover">My library</Link>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}
