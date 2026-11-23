"use client";

import { Block } from "@/features/office/scene/block";
import { BRAND_GOLD, BRAND_NAVY, PATH_END_Z } from "@/features/office/scene/office-exterior";

const GROUND_SIZE = 240;
const LAWN_COLOR = "#b4c79a";
const LAWN_STRIPE_COLOR = "#bbcca2";
const SIDEWALK_COLOR = "#e3dac6";
const CURB_COLOR = "#b9ae9a";
const ROAD_COLOR = "#5d625f";
const ROAD_START_Z = PATH_END_Z + 2;
const ROAD_WIDTH = 6.4;
const ROAD_CENTER_Z = ROAD_START_Z + ROAD_WIDTH / 2;
const GLASS = "#b9d3d6";

type Face = "+x" | "-x" | "+z" | "-z";

type Building = {
  position: [number, number];
  size: [number, number, number];
  face: Face;
  color: string;
};

// Gedung di sekeliling kantor, menghadap ke kantor. Palet krem, sage, dan hijau agar serasi dengan merek Rintis AI.
const BUILDINGS: readonly Building[] = [
  { position: [-14, -26], size: [14, 10, 8], face: "+z", color: "#efe7d6" },
  { position: [8, -27], size: [12, 13, 8], face: "+z", color: "#d5ddc9" },
  { position: [29, -23], size: [10, 9, 8], face: "+z", color: "#e6d3b4" },
  { position: [-35, -4], size: [8, 9, 16], face: "+x", color: "#d5ddc9" },
  { position: [-35, 16], size: [8, 7, 10], face: "+x", color: "#efe7d6" },
  { position: [35, -6], size: [8, 11, 14], face: "-x", color: "#c9d8d1" },
  { position: [35, 14], size: [8, 8, 10], face: "-x", color: "#e6d3b4" },
  { position: [-22, 42], size: [12, 8, 8], face: "-z", color: "#efe7d6" },
  { position: [0, 42], size: [14, 11, 8], face: "-z", color: "#d5ddc9" },
  { position: [22, 42], size: [10, 7, 8], face: "-z", color: "#e6d3b4" },
];

const TREES: readonly [number, number, number][] = [
  [-15, 17, 1],
  [-8, 21, 1.15],
  [1, 16.5, 0.95],
  [6.5, 21, 1.1],
  [22, 18, 1.2],
  [26, 22, 1],
  [-23, 15, 1.1],
  [-27, 21, 1],
  [-25, -6, 1.1],
  [-26, 3, 1],
  [-24, 9, 1.2],
  [-12, -14.5, 1.1],
  [2, -15, 1],
  [16, -14.5, 1.15],
  [-24, -14, 1.2],
  [25, -12, 1],
  [25, 0, 1.1],
  [24, 7, 1.2],
  [26, -6, 0.95],
];

const LAWN_STRIPES = Array.from({ length: 14 }, (_, index) => -52 + index * 8);
const ROAD_DASHES = Array.from({ length: 20 }, (_, index) => -57 + index * 6);

function Tree({ x, z, scale }: { x: number; z: number; scale: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block position={[0, 0.8 * scale, 0]} size={[0.4 * scale, 1.6 * scale, 0.4 * scale]} color="#7c5a3c" roughness={0.9} />
      <mesh position={[0, 2.5 * scale, 0]} castShadow>
        <sphereGeometry args={[1.3 * scale, 12, 10]} />
        <meshStandardMaterial color="#5f8a62" roughness={0.9} />
      </mesh>
      <mesh position={[0.75 * scale, 3.2 * scale, 0.3 * scale]} castShadow>
        <sphereGeometry args={[0.9 * scale, 10, 8]} />
        <meshStandardMaterial color="#7aa573" roughness={0.9} />
      </mesh>
      <mesh position={[-0.65 * scale, 3.0 * scale, -0.4 * scale]} castShadow>
        <sphereGeometry args={[0.8 * scale, 10, 8]} />
        <meshStandardMaterial color="#6f9a6a" roughness={0.9} />
      </mesh>
    </group>
  );
}

function BuildingBlock({ position: [x, z], size: [width, height, depth], face, color }: Building) {
  const alongX = face === "+z" || face === "-z";
  const faceLength = alongX ? width : depth;
  const offset = (alongX ? depth : width) / 2 + 0.03;
  const sign = face.startsWith("+") ? 1 : -1;
  const cols = Math.max(1, Math.floor((faceLength - 1) / 2.4));
  const rows = Math.max(1, Math.floor((height - 3) / 2.6));
  const place = (along: number, y: number): [number, number, number] =>
    alongX ? [x + along, y, z + sign * offset] : [x + sign * offset, y, z + along];
  const windowSize: [number, number, number] = alongX ? [1.3, 1.5, 0.06] : [0.06, 1.5, 1.3];
  const bandSize: [number, number, number] = alongX ? [faceLength - 1, 2, 0.08] : [0.08, 2, faceLength - 1];
  const roofSize: [number, number, number] = [width + 0.5, 0.4, depth + 0.5];
  return (
    <group>
      <Block position={[x, height / 2, z]} size={[width, height, depth]} color={color} roughness={0.85} />
      <Block position={[x, height + 0.2, z]} size={roofSize} color={BRAND_NAVY} roughness={0.6} />
      <Block position={place(0, 1.2)} size={bandSize} color="#2f3b37" roughness={0.5} />
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: cols }, (_, col) => (
          <Block key={`${row}-${col}`} position={place((col - (cols - 1) / 2) * 2.4, 3.6 + row * 2.6)} size={windowSize} color={GLASS} roughness={0.2} />
        )),
      )}
    </group>
  );
}

function Car({ x, color, direction }: { x: number; color: string; direction: 1 | -1 }) {
  const z = ROAD_START_Z + (direction === 1 ? ROAD_WIDTH * 0.72 : ROAD_WIDTH * 0.28);
  return (
    <group position={[x, 0, z]} rotation={[0, direction === 1 ? 0 : Math.PI, 0]}>
      <Block position={[0, 0.65, 0]} size={[3.8, 0.7, 1.7]} color={color} roughness={0.5} />
      <Block position={[-0.2, 1.25, 0]} size={[2.0, 0.6, 1.5]} color={color} roughness={0.5} />
      <Block position={[-0.2, 1.28, 0]} size={[1.8, 0.42, 1.54]} color="#2f3b37" roughness={0.3} />
      <Block position={[1.92, 0.7, 0.55]} size={[0.06, 0.15, 0.3]} color="#fff0c4" roughness={0.3} />
      <Block position={[1.92, 0.7, -0.55]} size={[0.06, 0.15, 0.3]} color="#fff0c4" roughness={0.3} />
      {[-1.2, 1.2].flatMap((dx) =>
        [-0.85, 0.85].map((dz) => (
          <mesh key={`${dx}-${dz}`} position={[dx, 0.35, dz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.35, 0.3, 14]} />
            <meshStandardMaterial color="#26231f" roughness={0.8} />
          </mesh>
        )),
      )}
    </group>
  );
}

// Latar luar kantor: halaman berumput bergaris, trotoar dan jalan, gedung sekitar, pohon, dan mobil. Semuanya dibangun dari balok agar ringan.
export function OfficeBackdrop() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color={LAWN_COLOR} roughness={1} />
      </mesh>
      {LAWN_STRIPES.map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x + 4, -0.005, 18.5]} receiveShadow>
          <planeGeometry args={[4, ROAD_START_Z - 12]} />
          <meshStandardMaterial color={LAWN_STRIPE_COLOR} roughness={1} />
        </mesh>
      ))}

      <Block position={[0, 0.01, PATH_END_Z + 1]} size={[GROUND_SIZE, 0.02, 2]} color={SIDEWALK_COLOR} roughness={0.95} />
      <Block position={[0, 0.06, ROAD_START_Z - 0.08]} size={[GROUND_SIZE, 0.12, 0.16]} color={CURB_COLOR} roughness={0.8} />
      <Block position={[0, 0.01, ROAD_CENTER_Z]} size={[GROUND_SIZE, 0.02, ROAD_WIDTH]} color={ROAD_COLOR} roughness={0.95} />
      <Block position={[0, 0.06, ROAD_START_Z + ROAD_WIDTH + 0.08]} size={[GROUND_SIZE, 0.12, 0.16]} color={CURB_COLOR} roughness={0.8} />
      <Block position={[0, 0.01, ROAD_START_Z + ROAD_WIDTH + 1]} size={[GROUND_SIZE, 0.02, 2]} color={SIDEWALK_COLOR} roughness={0.95} />
      {ROAD_DASHES.map((x) => (
        <Block key={x} position={[x, 0.025, ROAD_CENTER_Z]} size={[3, 0.01, 0.16]} color="#f7f5f0" roughness={0.8} />
      ))}
      <Block position={[0, 0.025, ROAD_START_Z + 0.5]} size={[GROUND_SIZE, 0.01, 0.08]} color={BRAND_GOLD} roughness={0.8} />

      <Car x={-24} color={BRAND_NAVY} direction={1} />
      <Car x={11} color={BRAND_GOLD} direction={-1} />
      <Car x={34} color="#f7f5f0" direction={1} />

      {BUILDINGS.map((building) => (
        <BuildingBlock key={`${building.position[0]}-${building.position[1]}`} {...building} />
      ))}
      {TREES.map(([x, z, scale]) => (
        <Tree key={`${x}-${z}`} x={x} z={z} scale={scale} />
      ))}
    </group>
  );
}
