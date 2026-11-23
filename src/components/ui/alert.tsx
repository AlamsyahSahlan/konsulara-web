import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

export type AlertTone = "info" | "success" | "warning" | "error";

const TONE_CLASSES: Record<AlertTone, string> = {
  info: "border-brand/50 bg-brand-soft text-brand-strong",
  success: "border-success/40 bg-success-soft text-success",
  warning: "border-warning/40 bg-warning-soft text-warning",
  error: "border-danger/40 bg-danger-soft text-danger",
};

export type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  tone?: AlertTone;
  title: ReactNode;
};

// Kesalahan memakai role="alert" agar dibacakan segera oleh pembaca layar.
export function Alert({ tone = "info", title, children, className, ...props }: AlertProps) {
  return (
    <div
      {...props}
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-lg border px-4 py-3", TONE_CLASSES[tone], className)}
    >
      <p className="font-semibold">{title}</p>
      {children ? <div className="mt-1 text-sm">{children}</div> : null}
    </div>
  );
}
