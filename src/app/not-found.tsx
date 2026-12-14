import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6 text-center">
      <div>
        <p className="font-display text-6xl font-semibold text-accent">404</p>
        <h1 className="mt-2 text-lg font-semibold text-ink">Sayfa bulunamadı</h1>
        <p className="mt-1 text-sm text-muted">Kayıt silinmiş veya adres hatalı olabilir.</p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Genel bakışa dön</Link>
        </Button>
      </div>
    </main>
  );
}
