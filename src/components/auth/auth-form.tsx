"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { signIn, signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const authSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().optional(),
});

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || (mode === "signup" ? "/library" : "/");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const form = useForm<z.infer<typeof authSchema>>({
    resolver: zodResolver(authSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof authSchema>) {
    if (mode === "signup" && (!values.name || values.name.trim().length < 2 || values.name.length > 120)) {
      form.setError("name", { message: "Enter a name between 2 and 120 characters" });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === "signup"
          ? await signUp.email({ name: values.name!.trim(), email: values.email, password: values.password })
          : await signIn.email({ email: values.email, password: values.password });
      if (result.error) throw new Error(result.error.message || "Authentication failed");
      router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not continue");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="sv-gold-rule" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-gold">Sabbath Voice account</p>
      <h1 className="sv-serif mt-2 text-3xl font-bold text-ink">{mode === "signup" ? "Join Sabbath Voice" : "Welcome back"}</h1>
      <p className="mt-2 text-sm text-muted">
        {mode === "signup"
          ? "Create a free account to bookmark messages, save your listening progress and organize playlists."
          : "Sign in to continue your listening journey."}
      </p>

      <form onSubmit={form.handleSubmit(onSubmit)} className="sv-card mt-7 space-y-4 p-6">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {mode === "signup" && (
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">Full name</span>
            <Input placeholder="e.g. Tapiwa Moyo" autoComplete="name" {...form.register("name")} />
            {form.formState.errors.name && <span className="text-xs text-red-600">{form.formState.errors.name.message}</span>}
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-muted">Email</span>
          <Input type="email" placeholder="you@example.com" autoComplete="email" {...form.register("email")} />
          {form.formState.errors.email && <span className="text-xs text-red-600">{form.formState.errors.email.message}</span>}
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-muted">Password</span>
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="At least 8 characters"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className="pr-10"
              {...form.register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {form.formState.errors.password && <span className="text-xs text-red-600">{form.formState.errors.password.message}</span>}
        </label>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "signup" ? "Create account" : "Sign in"}
        </Button>
        <p className="text-center text-sm text-muted">
          {mode === "signup" ? (
            <>Already have an account? <Link href="/login" className="font-semibold text-green hover:underline">Sign in</Link></>
          ) : (
            <>New to Sabbath Voice? <Link href="/signup" className="font-semibold text-green hover:underline">Join free</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
