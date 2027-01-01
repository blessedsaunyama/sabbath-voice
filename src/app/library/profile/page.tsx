import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { SignOutButton } from "@/components/library/sign-out-button";
import { ProfileForm } from "@/components/library/profile-form";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/library/profile");

  const [row] = await db
    .select({
      name: users.name,
      username: users.username,
      email: users.email,
      image: users.image,
      bio: users.bio,
      churchAffiliation: users.churchAffiliation,
      country: users.country,
      location: users.location,
      phone: users.phone,
      role: users.role,
      isPresenter: users.isPresenter,
      profileVisibility: users.profileVisibility,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const profile = row ?? {
    name: user.name, username: null, email: user.email, image: user.image ?? null,
    bio: "", churchAffiliation: "", country: "", location: "", phone: null,
    role: user.role, isPresenter: user.isPresenter,
    profileVisibility: { bio: true, churchAffiliation: true, country: true, location: true, phone: false, email: false },
    createdAt: new Date(),
  };

  return (
    <div className="sv-container max-w-3xl py-10">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Account</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">Your profile</h1>
      <p className="mt-2 text-sm text-muted">Manage your account details and choose what is visible publicly. Email and phone are private by default.</p>

      <div className="sv-card mt-6 p-5">
        <dl className="grid gap-4 sm:grid-cols-3 text-sm">
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Role</dt><dd className="mt-1 capitalize text-ink">{profile.role.replace("_", " ")}{profile.isPresenter ? " · Presenter" : ""}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Member since</dt><dd className="mt-1 text-ink">{formatDate(profile.createdAt)}</dd></div>
          <div><dt className="text-xs font-semibold uppercase tracking-wider text-muted">Presenter access</dt><dd className="mt-1 text-ink">{profile.isPresenter ? "Active" : "Not granted"}</dd></div>
        </dl>
      </div>

      <ProfileForm initial={profile} />

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/library" className="rounded-xl bg-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-hover">My library</Link>
        {profile.isPresenter && <Link href="/presenter" className="rounded-xl border border-line bg-card px-4 py-2 text-sm font-semibold text-ink hover:bg-chip">Presenter dashboard</Link>}
        <SignOutButton />
      </div>
    </div>
  );
}
