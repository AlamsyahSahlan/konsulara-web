import type { TableHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Table({
  caption,
  className,
  children,
  ...props
}: TableHTMLAttributes<HTMLTableElement> & { caption: string }) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-border focus-visible:outline-2 focus-visible:outline-focus"
    >
      <table
        {...props}
        className={cn(
          "w-full text-left text-sm [&_th]:bg-surface-muted [&_th]:font-semibold [&_th]:p-3 [&_td]:p-3 [&_td]:align-top [&_tr:not(:last-child)]:border-b [&_tr]:border-border",
          className,
        )}
      >
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
