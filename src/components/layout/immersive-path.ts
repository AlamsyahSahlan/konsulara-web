// Rute imersif tampil tanpa sidebar agar pengalaman 3D dapat memenuhi layar.
const IMMERSIVE_PREFIXES = ["/office"] as const;

export function isImmersivePath(pathname: string | null): boolean {
  if (!pathname) {
    return false;
  }
  return IMMERSIVE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
