"use client";

import {
  ENTRANCE_HALF_WIDTH,
  ENTRANCE_X,
  OFFICE_HALF_X,
  OFFICE_HALF_Z,
  WALL_HEIGHT,
} from "@/features/office/layout";
import { Block } from "@/features/office/scene/block";
import { BrandLogo, SignText } from "@/features/office/scene/brand-sign";

// Palet Rintis AI: hijau tua, emas, dan krem.
export const BRAND_NAVY = "#12325a";
export const BRAND_GOLD = "#e9c36e";
const BRAND_CREAM = "#f7f5f0";
const STONE = "#a59a86";
const STONE_LIGHT = "#d9cfba";
const FRAME_DARK = "#2f3b37";
const GLASS = "#b9d3d6";

const CAP_HEIGHT = 0.25;
const CAP_DEPTH = 0.5;
const PLINTH_HEIGHT = 0.45;
const PLINTH_DEPTH = 0.3;
const WALL_OUTER = 0.1;
const DOOR_LEFT = ENTRANCE_X - ENTRANCE_HALF_WIDTH;
const DOOR_RIGHT = ENTRANCE_X + ENTRANCE_HALF_WIDTH;
const PATH_START_Z = 12.2;
export const PATH_END_Z = 24.6;
const PATH_WIDTH = 4.4;

type Vec3 = [number, number, number];

// Jendela hiasan di sisi luar dinding. Sumbu lokal +z menghadap keluar gedung.
function WallWindow({ position, rotationY }: { position: Vec3; rotationY: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Block position={[0, 0, 0]} size={[1.8, 1.3, 0.1]} color={FRAME_DARK} roughness={0.6} />
      <Block position={[0, 0, 0.03]} size={[1.6, 1.1, 0.06]} color={GLASS} roughness={0.15} />
      <Block position={[0, 0, 0.07]} size={[0.06, 1.1, 0.04]} color={FRAME_DARK} />
      <Block position={[0, 0, 0.07]} size={[1.6, 0.06, 0.04]} color={FRAME_DARK} />
      <Block position={[0, -0.72, 0.1]} size={[2.1, 0.08, 0.28]} color={STONE_LIGHT} roughness={0.7} />
    </group>
  );
}

const WINDOW_Y = 1.7;
const NORTH_WINDOWS = [-14.5, -5.5, 3.5, 12, 16.5];
const SOUTH_WINDOWS = [-14.5, -5.5, 3.5, 9.3];
const SIDE_WINDOWS = [-6.5, 0, 6.5];

function Facade() {
  const outerX = OFFICE_HALF_X + WALL_OUTER;
  const outerZ = OFFICE_HALF_Z + WALL_OUTER;
  const capY = WALL_HEIGHT + CAP_HEIGHT / 2;
  const plinthY = PLINTH_HEIGHT / 2;
  const plinthOffsetX = outerX + PLINTH_DEPTH / 2;
  const plinthOffsetZ = outerZ + PLINTH_DEPTH / 2;
  const fullLength = OFFICE_HALF_X * 2 + 1.2;
  const fullDepth = OFFICE_HALF_Z * 2 + 1.2;
  const southLeft = DOOR_LEFT - (-OFFICE_HALF_X - 0.6);
  const southRight = OFFICE_HALF_X + 0.6 - DOOR_RIGHT;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block position={[0, capY, side * OFFICE_HALF_Z]} size={[fullLength, CAP_HEIGHT, CAP_DEPTH]} color={BRAND_NAVY} roughness={0.5} />
          <Block position={[side * OFFICE_HALF_X, capY, 0]} size={[CAP_DEPTH, CAP_HEIGHT, fullDepth]} color={BRAND_NAVY} roughness={0.5} />
          <Block position={[0, WALL_HEIGHT + CAP_HEIGHT + 0.02, side * OFFICE_HALF_Z]} size={[fullLength, 0.04, 0.16]} color={BRAND_GOLD} roughness={0.4} />
          <Block position={[side * OFFICE_HALF_X, WALL_HEIGHT + CAP_HEIGHT + 0.02, 0]} size={[0.16, 0.04, fullDepth]} color={BRAND_GOLD} roughness={0.4} />
          <Block position={[side * plinthOffsetX, plinthY, 0]} size={[PLINTH_DEPTH, PLINTH_HEIGHT, fullDepth + 0.6]} color={STONE} roughness={0.8} />
        </group>
      ))}
      <Block position={[0, plinthY, -plinthOffsetZ]} size={[fullLength + 0.6, PLINTH_HEIGHT, PLINTH_DEPTH]} color={STONE} roughness={0.8} />
      <Block position={[-OFFICE_HALF_X - 0.6 + southLeft / 2, plinthY, plinthOffsetZ]} size={[southLeft, PLINTH_HEIGHT, PLINTH_DEPTH]} color={STONE} roughness={0.8} />
      <Block position={[DOOR_RIGHT + southRight / 2, plinthY, plinthOffsetZ]} size={[southRight, PLINTH_HEIGHT, PLINTH_DEPTH]} color={STONE} roughness={0.8} />

      {NORTH_WINDOWS.map((x) => (
        <WallWindow key={`n-${x}`} position={[x, WINDOW_Y, -outerZ - 0.02]} rotationY={Math.PI} />
      ))}
      {SOUTH_WINDOWS.map((x) => (
        <WallWindow key={`s-${x}`} position={[x, WINDOW_Y, outerZ + 0.02]} rotationY={0} />
      ))}
      {SIDE_WINDOWS.map((z) => (
        <group key={`side-${z}`}>
          <WallWindow position={[-outerX - 0.02, WINDOW_Y, z]} rotationY={-Math.PI / 2} />
          <WallWindow position={[outerX + 0.02, WINDOW_Y, z]} rotationY={Math.PI / 2} />
        </group>
      ))}
    </group>
  );
}

// Pintu masuk utama: pintu kaca geser, kanopi hijau dengan papan logo Rintis AI, tangga, dan pot tanaman.
function Entrance() {
  const paneWidth = ENTRANCE_HALF_WIDTH - 0.16;
  return (
    <group>
      {[DOOR_LEFT + 0.08, DOOR_RIGHT - 0.08].map((x) => (
        <Block key={x} position={[x, 1.4, OFFICE_HALF_Z]} size={[0.16, 2.8, 0.36]} color={BRAND_NAVY} roughness={0.5} />
      ))}
      <Block position={[ENTRANCE_X, 2.65, OFFICE_HALF_Z]} size={[ENTRANCE_HALF_WIDTH * 2, 0.3, 0.36]} color={BRAND_NAVY} roughness={0.5} />
      {[-1, 1].map((side) => {
        const x = ENTRANCE_X + side * (paneWidth / 2 + 0.01);
        return (
          <group key={side}>
            <mesh position={[x, 1.25, OFFICE_HALF_Z]}>
              <boxGeometry args={[paneWidth, 2.4, 0.05]} />
              <meshStandardMaterial color="#cfe3db" transparent opacity={0.32} roughness={0.1} depthWrite={false} />
            </mesh>
            <Block position={[x, 2.45, OFFICE_HALF_Z]} size={[paneWidth, 0.08, 0.08]} color={FRAME_DARK} />
            <Block position={[x, 0.06, OFFICE_HALF_Z]} size={[paneWidth, 0.12, 0.08]} color={FRAME_DARK} />
            <Block position={[x - side * (paneWidth / 2), 1.25, OFFICE_HALF_Z]} size={[0.06, 2.4, 0.08]} color={FRAME_DARK} />
            <Block position={[ENTRANCE_X + side * 0.14, 1.1, OFFICE_HALF_Z + 0.07]} size={[0.04, 0.7, 0.05]} color={BRAND_GOLD} roughness={0.3} />
          </group>
        );
      })}

      <Block position={[ENTRANCE_X, 0.12, 10.6]} size={[4.0, 0.24, 1.2]} color={STONE_LIGHT} roughness={0.8} />
      <Block position={[ENTRANCE_X, 0.06, 11.7]} size={[4.4, 0.12, 1.0]} color="#cbc0a9" roughness={0.8} />
      <Block position={[ENTRANCE_X, 0.255, 10.65]} size={[2.4, 0.03, 0.7]} color={BRAND_NAVY} roughness={1} />
      <Block position={[ENTRANCE_X, 0.275, 10.65]} size={[2.2, 0.012, 0.5]} color={BRAND_CREAM} roughness={1} />

      <Block position={[ENTRANCE_X, 3.3, 11.5]} size={[6.6, 0.22, 3.4]} color={BRAND_NAVY} roughness={0.5} />
      <Block position={[ENTRANCE_X, 3.3, 13.2]} size={[6.7, 0.28, 0.1]} color={BRAND_GOLD} roughness={0.4} />
      {[ENTRANCE_X - 3, ENTRANCE_X + 3].map((x) => (
        <group key={x}>
          <Block position={[x, 1.6, 12.9]} size={[0.18, 3.2, 0.18]} color={BRAND_CREAM} roughness={0.5} />
          <Block position={[x, 0.08, 12.9]} size={[0.34, 0.16, 0.34]} color={STONE} roughness={0.8} />
        </group>
      ))}
      <Block position={[ENTRANCE_X, 3.185, 11.5]} size={[6.2, 0.02, 3.0]} color="#fff3d2" roughness={0.3} />
      <pointLight position={[ENTRANCE_X, 3.0, 11.8]} intensity={7} distance={9} color="#ffe9bf" />

      {[ENTRANCE_X - 2.4, ENTRANCE_X + 2.4].map((x) => (
        <Block key={x} position={[x, 3.6, 10.5]} size={[0.14, 0.4, 0.14]} color={FRAME_DARK} />
      ))}
      <Block position={[ENTRANCE_X, 4.15, 10.5]} size={[5.8, 1.2, 0.2]} color={BRAND_NAVY} roughness={0.5} />
      <Block position={[ENTRANCE_X, 4.15, 10.62]} size={[5.6, 1.0, 0.04]} color={BRAND_GOLD} roughness={0.4} />
      <Block position={[ENTRANCE_X, 4.15, 10.64]} size={[5.4, 0.85, 0.04]} color={BRAND_NAVY} roughness={0.5} />
      <BrandLogo position={[ENTRANCE_X - 2.3, 4.15, 10.67]} size={0.78} />
      <SignText position={[ENTRANCE_X - 1.75, 4.3, 10.67]} size={0.5} color={BRAND_CREAM} anchorX="left">
        Konsulara
      </SignText>
      <SignText position={[ENTRANCE_X - 1.75, 3.88, 10.67]} size={0.17} color={BRAND_GOLD} bold={false} anchorX="left">
        Temukan konsultan yang tepat.
      </SignText>

      {[ENTRANCE_X - 2.55, ENTRANCE_X + 2.55].map((x) => (
        <group key={x} position={[x, 0, 10.8]}>
          <Block position={[0, 0.3, 0]} size={[0.9, 0.6, 0.9]} color={BRAND_CREAM} roughness={0.6} />
          <Block position={[0, 0.62, 0]} size={[0.78, 0.04, 0.78]} color="#5b4636" roughness={1} />
          <mesh position={[0, 1.0, 0]} castShadow>
            <sphereGeometry args={[0.5, 12, 10]} />
            <meshStandardMaterial color="#4f7a5a" roughness={0.9} />
          </mesh>
          <mesh position={[0.2, 1.4, 0.05]} castShadow>
            <sphereGeometry args={[0.3, 10, 8]} />
            <meshStandardMaterial color="#6f9a6a" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const PATH_LENGTH = PATH_END_Z - PATH_START_Z;
const PATH_CENTER_Z = (PATH_START_Z + PATH_END_Z) / 2;
const PATH_JOINTS = Array.from({ length: Math.floor(PATH_LENGTH / 1.5) }, (_, index) => PATH_START_Z + (index + 1) * 1.5);
const HEDGE_Z = 12.0;
const HEDGE_SEGMENTS: readonly [number, number][] = [
  [-18.6, ENTRANCE_X - PATH_WIDTH / 2 - 0.3],
  [ENTRANCE_X + PATH_WIDTH / 2 + 0.3, 18.6],
];
const LAMP_ZS = [15, 19.5, 24];
const BENCH_XS = [-12, -2, 6.2];

function Path() {
  return (
    <group>
      <Block position={[ENTRANCE_X, 0.02, PATH_CENTER_Z]} size={[PATH_WIDTH, 0.04, PATH_LENGTH]} color={STONE_LIGHT} roughness={0.9} />
      {PATH_JOINTS.map((z) => (
        <Block key={z} position={[ENTRANCE_X, 0.045, z]} size={[PATH_WIDTH, 0.01, 0.04]} color="#c4b89f" roughness={1} />
      ))}
      <Block position={[ENTRANCE_X, 0.046, PATH_CENTER_Z]} size={[0.12, 0.01, PATH_LENGTH]} color={BRAND_GOLD} roughness={0.6} />
      {[-1, 1].map((side) => (
        <Block key={side} position={[ENTRANCE_X + side * (PATH_WIDTH / 2 + 0.08), 0.05, PATH_CENTER_Z]} size={[0.16, 0.1, PATH_LENGTH]} color={STONE} roughness={0.8} />
      ))}
      <Block position={[0, 0.016, 11.0]} size={[OFFICE_HALF_X * 2 + 2.4, 0.032, 1.2]} color="#e0d6c1" roughness={0.95} />
    </group>
  );
}

function Hedges() {
  return (
    <group>
      {HEDGE_SEGMENTS.map(([from, to]) => {
        const length = to - from;
        const center = (from + to) / 2;
        const flowers = Array.from({ length: Math.floor(length / 1.1) }, (_, index) => from + 0.6 + index * 1.1);
        return (
          <group key={from}>
            <Block position={[center, 0.4, HEDGE_Z]} size={[length, 0.8, 0.9]} color="#5f8a62" roughness={0.95} />
            <Block position={[center, 0.84, HEDGE_Z]} size={[length - 0.2, 0.12, 0.7]} color="#7aa573" roughness={0.95} />
            {flowers.map((x, index) => (
              <Block
                key={x}
                position={[x, 0.55 + (index % 3) * 0.1, HEDGE_Z + 0.46]}
                size={[0.12, 0.12, 0.05]}
                color={[BRAND_GOLD, "#f7f5f0", "#e8a08a"][index % 3] ?? BRAND_GOLD}
                roughness={0.7}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

function LampPost({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <Block position={[0, 0.1, 0]} size={[0.3, 0.2, 0.3]} color={STONE} roughness={0.8} />
      <Block position={[0, 1.6, 0]} size={[0.1, 3.0, 0.1]} color={FRAME_DARK} roughness={0.6} />
      <Block position={[0, 3.12, 0]} size={[0.4, 0.08, 0.4]} color={BRAND_NAVY} roughness={0.5} />
      <mesh position={[0, 2.95, 0]}>
        <boxGeometry args={[0.3, 0.26, 0.3]} />
        <meshStandardMaterial color="#fff0c4" emissive="#ffe6a0" emissiveIntensity={0.9} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Bench({ x }: { x: number }) {
  return (
    <group position={[x, 0, 11.0]}>
      <Block position={[0, 0.45, 0]} size={[1.8, 0.08, 0.5]} color="#c99a66" roughness={0.6} />
      <Block position={[0, 0.8, -0.22]} size={[1.8, 0.45, 0.06]} color="#c99a66" roughness={0.6} />
      {[-0.8, 0.8].map((dx) => (
        <Block key={dx} position={[dx, 0.22, 0]} size={[0.08, 0.44, 0.44]} color={FRAME_DARK} />
      ))}
    </group>
  );
}

// Tampilan luar gedung Rintis AI: dinding berlis hijau-emas, jendela, pintu masuk berkanopi, jalan setapak, pagar tanaman, lampu taman, dan bangku.
export function OfficeExterior() {
  return (
    <group>
      <Facade />
      <Entrance />
      <Path />
      <Hedges />
      {[ENTRANCE_X - PATH_WIDTH / 2 - 0.7, ENTRANCE_X + PATH_WIDTH / 2 + 0.7].flatMap((x) =>
        LAMP_ZS.map((z) => <LampPost key={`${x}-${z}`} position={[x, 0, z]} />),
      )}
      {BENCH_XS.map((x) => (
        <Bench key={x} x={x} />
      ))}
    </group>
  );
}
