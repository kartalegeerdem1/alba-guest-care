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
        title="Something went wrong"
        description="The page could not be loaded. Your data is safe — please try again."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </Card>
  );
}
