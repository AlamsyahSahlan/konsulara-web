import type { Box } from "@/features/office/movement";

export type Vec3 = { readonly x: number; readonly y: number; readonly z: number };

const EPSILON = 1e-9;

// Jarak dari titik asal sepanjang arah (vektor satuan) hingga menabrak dinding pertama, atau maxDistance bila bebas.
// Setiap kotak berupa dinding setinggi `height` dari lantai. Dipakai agar kamera orang ketiga maju mendekati pemain
// ketika terhalang dinding, seperti kamera pada game Roblox.
export function clearDistance(origin: Vec3, direction: Vec3, maxDistance: number, boxes: readonly Box[], height: number): number {
  let nearest = maxDistance;
  for (const box of boxes) {
    let tMin = 0;
    let tMax = nearest;
    const axes: [number, number, number, number][] = [
      [origin.x, direction.x, box.minX, box.maxX],
      [origin.y, direction.y, 0, height],
      [origin.z, direction.z, box.minZ, box.maxZ],
    ];
    let hit = true;
    for (const [o, d, lo, hi] of axes) {
      if (Math.abs(d) < EPSILON) {
        if (o < lo || o > hi) {
          hit = false;
          break;
        }
        continue;
      }
      const t1 = (lo - o) / d;
      const t2 = (hi - o) / d;
      tMin = Math.max(tMin, Math.min(t1, t2));
      tMax = Math.min(tMax, Math.max(t1, t2));
      if (tMin > tMax) {
        hit = false;
        break;
      }
    }
    if (hit && tMin < nearest) {
      nearest = tMin;
    }
  }
  return nearest;
}
