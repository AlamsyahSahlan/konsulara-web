import * as THREE from "three";

// Cache resource WebGL yang dipakai ulang oleh balok. Dibersihkan saat kanvas 3D di-unmount.
const geometryCache = new Map<string, THREE.BoxGeometry>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

export function getBoxGeometry(size: readonly [number, number, number]): THREE.BoxGeometry {
  const key = size.join(",");
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    geometryCache.set(key, geometry);
  }
  return geometry;
}

export function getStandardMaterial(color: string, roughness: number): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}`;
  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness });
    materialCache.set(key, material);
  }
  return material;
}

export function disposeBlockResources(): void {
  geometryCache.forEach((geometry) => geometry.dispose());
  materialCache.forEach((material) => material.dispose());
  geometryCache.clear();
  materialCache.clear();
}
