import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Alba Ankara Hotel · Guest Care", template: "%s · Alba Guest Care" },
  description: "Internal guest feedback & complaint management system.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
