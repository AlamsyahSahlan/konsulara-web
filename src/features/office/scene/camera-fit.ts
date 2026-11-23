// Perhitungan FOV dan jarak kamera overview agar seluruh kantor tetap terlihat pada layar sempit maupun lebar.
export const FOV_MIN_DEG = 40;
export const FOV_MAX_DEG = 75;
export const REFERENCE_HALF_HEIGHT = 0.74;
export const OFFICE_VISIBLE_HALF_WIDTH = 22;
export const MAX_OVERVIEW_SCALE = 2.2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// FOV vertikal (derajat) yang menjaga lebar kantor tetap terlihat. Layar lebar memakai FOV standar, layar sempit memakai FOV lebih besar.
export function verticalFovDeg(aspect: number): number {
  const safeAspect = Math.max(aspect, 0.01);
  const degrees = (2 * Math.atan(REFERENCE_HALF_HEIGHT / safeAspect) * 180) / Math.PI;
  return clamp(degrees, FOV_MIN_DEG, FOV_MAX_DEG);
}

// Faktor pengali jarak overview agar lebar kantor muat. Nilai minimum 1 berarti jarak dasar sudah cukup.
export function overviewScale(aspect: number, fovDeg: number, baseDistance: number): number {
  const safeAspect = Math.max(aspect, 0.01);
  const halfWidthPerDistance = Math.tan((fovDeg * Math.PI) / 360) * safeAspect;
  const neededDistance = OFFICE_VISIBLE_HALF_WIDTH / halfWidthPerDistance;
  return clamp(neededDistance / baseDistance, 1, MAX_OVERVIEW_SCALE);
}
