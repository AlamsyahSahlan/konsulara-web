"use client";

import { useId, useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

export function Tooltip({ content, children, ...props }: ButtonProps & { content: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative inline-flex">
      <Button
        {...props}
        aria-describedby={[props["aria-describedby"], id].filter(Boolean).join(" ")}
        onFocus={(event) => { setVisible(true); props.onFocus?.(event); }}
        onBlur={(event) => { setVisible(false); props.onBlur?.(event); }}
        onPointerEnter={(event) => { setVisible(true); props.onPointerEnter?.(event); }}
        onPointerLeave={(event) => { setVisible(false); props.onPointerLeave?.(event); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setVisible(false);
          props.onKeyDown?.(event);
        }}
      >
        {children}
      </Button>
      <span
        id={id}
        role="tooltip"
        hidden={!visible}
        className="pointer-events-none absolute top-full left-0 z-40 mt-2 w-52 rounded-md border border-border bg-surface p-2 text-xs text-foreground shadow-md"
      >
        {content}
      </span>
    </span>
  );
}
