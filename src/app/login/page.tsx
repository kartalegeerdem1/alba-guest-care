import type { Metadata } from "next";
import { BrandArc, BrandMark } from "@/components/layout/brand";
import { getBrandAssets } from "@/lib/brand/assets";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş" };
export const dynamic = "force-dynamic";

const DEMO_ACCOUNTS = [
  ["Ön Büro Şefi", "supervisor@alba-demo.local", "Supervisor#2026"],
  ["Ön Büro", "frontoffice@alba-demo.local", "FrontOffice#2026"],
  ["Kat Hizmetleri", "housekeeping@alba-demo.local", "Housekeeping#2026"],
] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const brand = getBrandAssets();
  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-[1.1fr_1fr]">
      {/* Görsel panel: otelin resmî fotoğrafları eklenmişse onları, yoksa düz kurumsal renk gösterir. */}
      <section className="relative hidden overflow-hidden bg-primary lg:block">
        {brand.exterior ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.exterior} alt="Alba Ankara Hotel dış cephe" className="absolute inset-0 size-full object-cover" />
        ) : null}
        <div className={brand.exterior ? "absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" : "absolute inset-0"} aria-hidden />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <BrandMark inverted logoSrc={brand.logo} />
          <div className="max-w-md">
            {brand.interior ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.interior} alt="Alba Ankara Hotel iç mekân" className="mb-8 h-36 w-56 rounded-lg object-cover shadow-pop ring-4 ring-white/20" />
            ) : null}
            <p className="text-sm font-medium text-white/80">Kocatepe · Kızılay · Ankara</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight">Misafir şikâyet ve geri bildirim takibi</h1>
            <p className="mt-4 text-[0.95rem] leading-relaxed text-white/80">
              Şikâyeti kaydedin, ilgili departmana iletin ve çözülene kadar takip edin.
            </p>
          </div>
          <p className="text-xs text-white/60">Otel içi personel sistemi · Yalnızca yetkili personel</p>
        </div>
      </section>

      <section className="relative flex items-center justify-center px-6 py-12">
        <BrandArc className="absolute inset-x-0 top-0" />
        <div className="w-full max-w-sm">
          <BrandMark className="mb-10 lg:hidden" logoSrc={brand.logo} />
          <h2 className="text-2xl font-semibold text-ink">Giriş yap</h2>
          <p className="mt-1.5 text-sm text-muted">Devam etmek için personel hesabınızla giriş yapın.</p>
          <LoginForm next={next} />
          <details className="mt-10 rounded-lg border border-line bg-subtle p-4 text-xs text-muted">
            <summary className="cursor-pointer font-medium text-ink-soft">Demo hesapları</summary>
            <p className="mt-2 text-faint">Kurgusal demo verisi — gerçek otel kayıtları değildir.</p>
            <dl className="mt-3 space-y-2 text-[0.72rem]">
              {DEMO_ACCOUNTS.map(([role, email, pw]) => (
                <div key={role}>
                  <dt className="font-medium text-ink-soft">{role}</dt>
                  <dd className="font-mono">
                    {email} · {pw}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </section>
    </main>
  );
}
