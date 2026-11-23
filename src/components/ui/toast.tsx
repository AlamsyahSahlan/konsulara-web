"use client";

import { X } from "lucide-react";
import { Alert, type AlertTone } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function Toast({
  message,
  tone = "success",
  onDismiss,
}: {
  message: string;
  tone?: AlertTone;
  onDismiss: () => void;
}) {
  return (
    <Alert tone={tone} title={message} className="relative pr-14">
      <Button
        variant="ghost"
        size="sm"
        aria-label="Tutup notifikasi"
        onClick={onDismiss}
        className="absolute top-1.5 right-2"
      >
        <X aria-hidden className="size-4" />
      </Button>
    </Alert>
  );
}
