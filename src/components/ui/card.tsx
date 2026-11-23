import type { HTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "article" | "section";
};

export function Card({ as: Tag = "div", className, ...props }: CardProps) {
  return (
    <Tag
      {...props}
      className={cn("rounded-xl border border-border bg-surface p-5 shadow-sm", className)}
    />
  );
}
