"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { isImmersivePath } from "@/components/layout/immersive-path";

type AppFrameProps = {
  publicShell: ReactNode;
  children: ReactNode;
};

// Semua halaman memakai kerangka situs (navigasi atas dan footer), kecuali Kantor Virtual yang layar penuh.
export function AppFrame({ publicShell, children }: AppFrameProps) {
  const pathname = usePathname();
  return isImmersivePath(pathname) ? children : publicShell;
}
