import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Alba Ankara · Şikâyet Takibi", template: "%s · Alba Ankara" },
  description: "Otel içi misafir geri bildirim ve şikâyet yönetim sistemi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
