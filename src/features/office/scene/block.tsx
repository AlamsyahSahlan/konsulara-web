import { useMemo } from "react";

import { getBoxGeometry, getStandardMaterial } from "@/features/office/scene/block-resources";

type Vec3 = [number, number, number];

type BlockProps = {
  position: Vec3;
  size: Vec3;
  color: string;
  rotation?: Vec3;
  roughness?: number;
};

// Balok dasar untuk furnitur dan dinding. Geometri dan material dibagi antar balok yang identik.
export function Block({ position, size, color, rotation, roughness = 0.8 }: BlockProps) {
  const [width, height, depth] = size;
  const geometry = useMemo(() => getBoxGeometry([width, height, depth]), [width, height, depth]);
  const material = useMemo(() => getStandardMaterial(color, roughness), [color, roughness]);
  return <mesh position={position} rotation={rotation} castShadow receiveShadow geometry={geometry} material={material} />;
}
