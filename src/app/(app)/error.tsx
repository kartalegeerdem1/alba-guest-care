"use client";
import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Card>
      <EmptyState
        icon={<AlertCircle />}
        title="Bir sorun oluştu"
        description="Sayfa yüklenemedi. Verileriniz güvende — lütfen tekrar deneyin."
        action={<Button onClick={reset}>Tekrar dene</Button>}
      />
    </Card>
  );
}
