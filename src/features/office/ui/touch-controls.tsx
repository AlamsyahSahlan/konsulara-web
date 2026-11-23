"use client";

import { useEffect } from "react";

import { clearMoves, setMove, toggleSeat, type MoveAction, type SceneRuntime } from "@/features/office/scene/scene-runtime";
import { cn } from "@/lib/cn";

type TouchControlsProps = {
  runtime: SceneRuntime;
};

const DIRECTIONS: readonly { action: MoveAction; label: string; className: string }[] = [
  { action: "forward", label: "Maju", className: "col-start-2 row-start-1" },
  { action: "left", label: "Kiri", className: "col-start-1 row-start-2" },
  { action: "right", label: "Kanan", className: "col-start-3 row-start-2" },
  { action: "back", label: "Mundur", className: "col-start-2 row-start-3" },
];

// Tombol arah untuk layar sentuh. Gerakan berhenti ketika jari diangkat, keluar tombol, atau jendela kehilangan fokus.
export function TouchControls({ runtime }: TouchControlsProps) {
  useEffect(() => {
    function release() {
      clearMoves(runtime);
    }
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("blur", release);
      clearMoves(runtime);
    };
  }, [runtime]);

  return (
    <div role="group" aria-label="Kontrol gerak sentuh" className="grid w-max grid-cols-3 grid-rows-3 gap-1.5 select-none touch-none">
      {DIRECTIONS.map(({ action, label, className }) => (
        <button
          key={action}
          type="button"
          aria-label={label}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setMove(runtime, action, true);
          }}
          onPointerUp={() => setMove(runtime, action, false)}
          onPointerCancel={() => setMove(runtime, action, false)}
          onLostPointerCapture={() => setMove(runtime, action, false)}
          className={cn(
            "flex size-12 items-center justify-center rounded-lg border border-border-strong bg-surface/90 text-sm font-medium text-foreground touch-none",
            "active:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            className,
          )}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        aria-label="Duduk atau berdiri"
        onClick={() => {
          toggleSeat(runtime);
        }}
        className={cn(
          "col-start-2 row-start-2 flex size-12 items-center justify-center rounded-lg border border-border-strong bg-brand-soft text-xs font-semibold text-foreground touch-manipulation",
          "active:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        )}
      >
        Duduk
      </button>
    </div>
  );
}
