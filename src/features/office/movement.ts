export type Vec2 = { readonly x: number; readonly z: number };

export type Box = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

export function boxAt(center: Vec2, halfX: number, halfZ: number): Box {
  return {
    minX: center.x - halfX,
    maxX: center.x + halfX,
    minZ: center.z - halfZ,
    maxZ: center.z + halfZ,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function circleOverlapsBox(center: Vec2, radius: number, box: Box): boolean {
  const nearestX = clamp(center.x, box.minX, box.maxX);
  const nearestZ = clamp(center.z, box.minZ, box.maxZ);
  return Math.hypot(center.x - nearestX, center.z - nearestZ) < radius;
}

export function isPositionFree(position: Vec2, radius: number, obstacles: readonly Box[]): boolean {
  return obstacles.every((box) => !circleOverlapsBox(position, radius, box));
}

export function clampToBounds(position: Vec2, bounds: Box, radius: number): Vec2 {
  return {
    x: clamp(position.x, bounds.minX + radius, bounds.maxX - radius),
    z: clamp(position.z, bounds.minZ + radius, bounds.maxZ - radius),
  };
}

// Gerak dipisah per sumbu agar avatar meluncur di sepanjang dinding, bukan berhenti total.
export function moveWithCollision(
  position: Vec2,
  delta: Vec2,
  radius: number,
  obstacles: readonly Box[],
  bounds: Box,
): Vec2 {
  let current = position;
  const alongX = { x: current.x + delta.x, z: current.z };
  if (isPositionFree(alongX, radius, obstacles)) {
    current = alongX;
  }
  const alongZ = { x: current.x, z: current.z + delta.z };
  if (isPositionFree(alongZ, radius, obstacles)) {
    current = alongZ;
  }
  return clampToBounds(current, bounds, radius);
}

// Dipakai agen: berjalan sepanjang rute yang sudah dirancang. Rute dirancang bebas dari furnitur.
export function followRoute(
  position: Vec2,
  route: readonly Vec2[],
  maxStep: number,
): { position: Vec2; route: readonly Vec2[] } {
  let current = position;
  let remaining = route;
  let budget = maxStep;
  while (remaining.length > 0 && budget > 0) {
    const target = remaining[0];
    if (!target) {
      break;
    }
    const d = distance(current, target);
    if (d <= budget) {
      current = target;
      budget -= d;
      remaining = remaining.slice(1);
    } else {
      const t = budget / d;
      current = {
        x: current.x + (target.x - current.x) * t,
        z: current.z + (target.z - current.z) * t,
      };
      budget = 0;
    }
  }
  return { position: current, route: remaining };
}
