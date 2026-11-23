// Dipanggil dari sisi klien saja. Menguji dukungan WebGL tanpa membuat renderer three.js.
export function detectWebGLSupport(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return context !== null;
  } catch {
    return false;
  }
}

let cachedSupport: boolean | null = null;

// Hasil dicache agar konteks WebGL uji tidak dibuat ulang setiap komponen dirender.
export function isWebGLSupported(): boolean {
  if (cachedSupport === null) {
    cachedSupport = detectWebGLSupport();
  }
  return cachedSupport;
}
