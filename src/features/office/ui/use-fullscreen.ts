"use client";

import { useCallback, useState, useSyncExternalStore, type RefObject } from "react";

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function getFullscreenSnapshot() {
  return Boolean(document.fullscreenElement);
}

function getFullscreenServerSnapshot() {
  return false;
}

function subscribeNone() {
  return () => undefined;
}

function getSupportSnapshot() {
  return document.fullscreenEnabled === true;
}

function getSupportServerSnapshot() {
  return false;
}

// Fullscreen hanya diaktifkan dari klik tombol pengguna. Kegagalan ditampilkan sebagai pesan, bukan dibiarkan diam.
export function useFullscreen(targetRef: RefObject<HTMLElement | null>) {
  const isFullscreen = useSyncExternalStore(subscribeFullscreen, getFullscreenSnapshot, getFullscreenServerSnapshot);
  const isSupported = useSyncExternalStore(subscribeNone, getSupportSnapshot, getSupportServerSnapshot);
  const [error, setError] = useState<string | null>(null);

  const toggle = useCallback(async () => {
    setError(null);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const target = targetRef.current;
      if (!target) {
        setError("Area kantor belum siap. Coba lagi sebentar.");
        return;
      }
      await target.requestFullscreen();
    } catch {
      setError("Peramban menolak mode layar penuh. Coba lagi atau gunakan layar penuh dari peramban.");
    }
  }, [targetRef]);

  return { isFullscreen, isSupported, error, toggle };
}
