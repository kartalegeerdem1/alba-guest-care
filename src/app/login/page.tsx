import type { Metadata } from "next";
import { BrandMark } from "@/components/layout/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" aria-hidden />
        <BrandMark inverted className="relative" />
        <div className="relative max-w-md">
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-gold">Kocatepe · Kızılay · Ankara</p>
          <h1 className="mt-4 font-display text-5xl font-medium leading-[1.05]">Every guest concern, followed through.</h1>
          <p className="mt-5 text-sm leading-relaxed text-white/70">
            Register feedback at the desk, route it to the right team, and track it to resolution — with the numbers ready when you need them.
          </p>
        </div>
        <p className="relative text-xs text-white/40">Internal staff system · Authorised personnel only</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <BrandMark className="mb-10 lg:hidden" />
          <h2 className="font-display text-3xl font-semibold text-ink">Sign in</h2>
          <p className="mt-1.5 text-sm text-muted">Use your staff account to continue.</p>
          <LoginForm next={next} />
          <div className="mt-10 rounded-xl border border-line bg-surface p-4 text-xs text-muted">
            <p className="font-medium text-ink-soft">Demonstration accounts</p>
            <p className="mt-0.5 text-faint">Fictional demo data — not real hotel records.</p>
            <dl className="mt-3 space-y-1.5 font-mono text-[0.7rem]">
              {[
                ["Supervisor", "supervisor@alba-demo.local", "Supervisor#2026"],
                ["Front Office", "frontoffice@alba-demo.local", "FrontOffice#2026"],
                ["Housekeeping", "housekeeping@alba-demo.local", "Housekeeping#2026"],
              ].map(([role, email, pw]) => (
                <div key={role} className="flex flex-wrap justify-between gap-x-2">
                  <dt className="font-sans font-medium text-ink-soft">{role}</dt>
                  <dd>
                    {email} · {pw}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
