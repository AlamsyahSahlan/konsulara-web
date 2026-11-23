"use client";

import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarLook, HairStyle } from "@/features/office/agent-visuals";
import { Block } from "@/features/office/scene/block";
import { useMediaQuery } from "@/lib/use-media-query";

// Tinggi pinggul saat berdiri dan duduk, relatif terhadap lantai.
export const STAND_HEIGHT = 0.6;
export const SEAT_HEIGHT = 0.45;

const SEATED_LEG_ANGLE = -Math.PI / 2;
const SEATED_ARM_ANGLE = -1.1;

export type FigurePose = "stand" | "walk" | "sit" | "type" | "talk" | "raise-hand";

export type FigureRefs = {
  root: RefObject<Group | null>;
  bob: RefObject<Group | null>;
  head: RefObject<Group | null>;
  armL: RefObject<Group | null>;
  armR: RefObject<Group | null>;
  legL: RefObject<Group | null>;
  legR: RefObject<Group | null>;
};

type AvatarFigureProps = {
  poseRef: RefObject<FigurePose>;
  look: AvatarLook;
};

const SHOE_COLOR = "#26231f";
const FACE_COLOR = "#2a2420";
const MOUTH_COLOR = "#8a3d33";
const GLASSES_COLOR = "#2b2a26";

// Rambut dari balok. Pusat kepala berada di y = 0.24, dengan sisi atas di 0.46 dan bagian depan di +z.
function Hair({ style, color }: { style: HairStyle; color: string }) {
  const cap = (
    <>
      <Block position={[0, 0.5, 0]} size={[0.48, 0.1, 0.46]} color={color} roughness={0.85} />
      <Block position={[0, 0.43, 0.215]} size={[0.44, 0.08, 0.05]} color={color} roughness={0.85} />
      <Block position={[-0.235, 0.34, -0.02]} size={[0.05, 0.24, 0.38]} color={color} roughness={0.85} />
      <Block position={[0.235, 0.34, -0.02]} size={[0.05, 0.24, 0.38]} color={color} roughness={0.85} />
      <Block position={[0, 0.34, -0.215]} size={[0.48, 0.28, 0.06]} color={color} roughness={0.85} />
    </>
  );
  switch (style) {
    case "long":
      return (
        <group>
          {cap}
          <Block position={[0, 0.08, -0.225]} size={[0.48, 0.7, 0.06]} color={color} roughness={0.85} />
          <Block position={[-0.235, 0.12, 0]} size={[0.05, 0.5, 0.3]} color={color} roughness={0.85} />
          <Block position={[0.235, 0.12, 0]} size={[0.05, 0.5, 0.3]} color={color} roughness={0.85} />
        </group>
      );
    case "bun":
      return (
        <group>
          {cap}
          <mesh position={[0, 0.64, -0.06]} castShadow>
            <sphereGeometry args={[0.14, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
        </group>
      );
    case "spiky":
      return (
        <group>
          {cap}
          {[-0.15, -0.05, 0.05, 0.15].map((x, index) => (
            <Block key={x} position={[x, 0.6 + (index % 2) * 0.04, 0]} size={[0.1, 0.14 + (index % 2) * 0.04, 0.34]} color={color} roughness={0.85} />
          ))}
        </group>
      );
    case "ponytail":
      return (
        <group>
          {cap}
          <Block position={[0, 0.38, -0.27]} size={[0.1, 0.1, 0.08]} color="#d9c8b0" />
          <Block position={[0, 0.16, -0.3]} size={[0.12, 0.4, 0.1]} color={color} roughness={0.85} />
        </group>
      );
    case "bob":
      return (
        <group>
          {cap}
          <Block position={[0, 0.2, -0.225]} size={[0.5, 0.46, 0.06]} color={color} roughness={0.85} />
          <Block position={[-0.245, 0.24, 0]} size={[0.05, 0.36, 0.34]} color={color} roughness={0.85} />
          <Block position={[0.245, 0.24, 0]} size={[0.05, 0.36, 0.34]} color={color} roughness={0.85} />
        </group>
      );
    default:
      return <group>{cap}</group>;
  }
}

function Face({ hair, glasses }: { hair: string; glasses: boolean }) {
  return (
    <group>
      {glasses ? (
        <>
          <Block position={[-0.1, 0.28, 0.212]} size={[0.15, 0.12, 0.02]} color={GLASSES_COLOR} />
          <Block position={[0.1, 0.28, 0.212]} size={[0.15, 0.12, 0.02]} color={GLASSES_COLOR} />
          <Block position={[0, 0.29, 0.212]} size={[0.06, 0.025, 0.02]} color={GLASSES_COLOR} />
        </>
      ) : null}
      <Block position={[-0.1, 0.28, 0.222]} size={[0.06, 0.08, 0.02]} color={FACE_COLOR} />
      <Block position={[0.1, 0.28, 0.222]} size={[0.06, 0.08, 0.02]} color={FACE_COLOR} />
      <Block position={[-0.1, 0.36, 0.212]} size={[0.1, 0.025, 0.02]} color={hair} />
      <Block position={[0.1, 0.36, 0.212]} size={[0.1, 0.025, 0.02]} color={hair} />
      <Block position={[0, 0.13, 0.212]} size={[0.12, 0.025, 0.02]} color={MOUTH_COLOR} />
      <Block position={[-0.075, 0.15, 0.212]} size={[0.03, 0.03, 0.02]} color={MOUTH_COLOR} />
      <Block position={[0.075, 0.15, 0.212]} size={[0.03, 0.03, 0.02]} color={MOUTH_COLOR} />
    </group>
  );
}

// Figur blok bergaya game: kepala kotak dengan wajah dan rambut, baju lengan pendek, sepatu. Sumbu depan figur adalah +z.
// Pose dibaca dari poseRef setiap frame, sehingga induk cukup mengubah nilainya tanpa re-render.
export function AvatarFigure({ poseRef, look }: AvatarFigureProps) {
  const { body: bodyColor, accent: accentColor, skin, hair, hairStyle, pants, glasses } = look;
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const rootRef = useRef<Group>(null);
  const bobRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const armLRef = useRef<Group>(null);
  const armRRef = useRef<Group>(null);
  const legLRef = useRef<Group>(null);
  const legRRef = useRef<Group>(null);

  useFrame((state) => {
    poseFigure(
      {
        root: rootRef,
        bob: bobRef,
        head: headRef,
        armL: armLRef,
        armR: armRRef,
        legL: legLRef,
        legR: legRRef,
      },
      poseRef.current,
      reducedMotion ? 0 : state.clock.elapsedTime,
    );
  });

  return (
    <group ref={rootRef}>
      {[
        { ref: legLRef, x: -0.13 },
        { ref: legRRef, x: 0.13 },
      ].map(({ ref, x }) => (
        <group key={x} ref={ref} position={[x, 0, 0]}>
          <Block position={[0, -0.28, 0]} size={[0.18, 0.56, 0.2]} color={pants} roughness={0.8} />
          <Block position={[0, -0.57, 0.03]} size={[0.2, 0.1, 0.27]} color={SHOE_COLOR} roughness={0.7} />
        </group>
      ))}
      <group ref={bobRef}>
        <Block position={[0, 0.28, 0]} size={[0.5, 0.56, 0.3]} color={bodyColor} roughness={0.6} />
        <Block position={[0, 0.03, 0]} size={[0.51, 0.06, 0.31]} color={SHOE_COLOR} roughness={0.6} />
        <Block position={[0, 0.54, 0.01]} size={[0.28, 0.05, 0.3]} color={accentColor} roughness={0.6} />
        <mesh position={[0, 0.3, 0.16]}>
          <boxGeometry args={[0.28, 0.12, 0.02]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.25} />
        </mesh>
        {[
          { ref: armLRef, x: -0.33 },
          { ref: armRRef, x: 0.33 },
        ].map(({ ref, x }) => (
          <group key={x} ref={ref} position={[x, 0.52, 0]}>
            <Block position={[0, -0.14, 0]} size={[0.17, 0.28, 0.17]} color={bodyColor} roughness={0.6} />
            <Block position={[0, -0.39, 0]} size={[0.14, 0.24, 0.14]} color={skin} roughness={0.7} />
          </group>
        ))}
        <group ref={headRef} position={[0, 0.6, 0]}>
          <Block position={[0, 0.24, 0]} size={[0.42, 0.44, 0.4]} color={skin} roughness={0.7} />
          <Face hair={hair} glasses={glasses === true} />
          <Hair style={hairStyle} color={hair} />
        </group>
      </group>
    </group>
  );
}


function setRotationX(ref: RefObject<Group | null>, angle: number): void {
  if (ref.current) {
    ref.current.rotation.x = angle;
  }
}

function setRotationZ(ref: RefObject<Group | null>, angle: number): void {
  if (ref.current) {
    ref.current.rotation.z = angle;
  }
}

function setPositionY(ref: RefObject<Group | null>, y: number): void {
  if (ref.current) {
    ref.current.position.y = y;
  }
}

const RAISED_ARM_ANGLE = -2.7;

// Animasi sederhana dihitung dari waktu, sehingga tidak perlu state React setiap frame.
export function poseFigure(refs: FigureRefs, pose: FigurePose, time: number): void {
  // Rotasi Z hanya dipakai pose angkat tangan, dan harus dikembalikan ke nol untuk pose lain.
  setRotationZ(refs.armR, pose === "raise-hand" ? -0.12 : 0);

  // Satu tangan terangkat dan ditahan, seperti mengajak bicara. Hanya ada gerak napas yang sangat halus.
  if (pose === "raise-hand") {
    setRotationX(refs.legL, 0);
    setRotationX(refs.legR, 0);
    setRotationX(refs.armR, RAISED_ARM_ANGLE + Math.sin(time * 1.5) * 0.03);
    setRotationX(refs.armL, Math.sin(time * 1.6) * 0.04);
    setPositionY(refs.bob, Math.sin(time * 2) * 0.015);
    if (refs.head.current) refs.head.current.rotation.set(-0.05, 0, 0);
    return;
  }

  if (pose === "walk") {
    const swing = Math.sin(time * 7.5);
    setRotationX(refs.legL, swing * 0.6);
    setRotationX(refs.legR, -swing * 0.6);
    setRotationX(refs.armL, -swing * 0.5);
    setRotationX(refs.armR, swing * 0.5);
    setPositionY(refs.bob, Math.abs(Math.sin(time * 15)) * 0.03);
    if (refs.head.current) refs.head.current.rotation.set(0, 0, 0);
    return;
  }

  if (pose === "sit" || pose === "type") {
    setRotationX(refs.legL, SEATED_LEG_ANGLE);
    setRotationX(refs.legR, SEATED_LEG_ANGLE);
    setPositionY(refs.bob, Math.sin(time * 2) * 0.01);
    if (pose === "sit") {
      setRotationX(refs.armL, SEATED_ARM_ANGLE);
      setRotationX(refs.armR, SEATED_ARM_ANGLE);
      if (refs.head.current) refs.head.current.rotation.set(0, Math.sin(time * 0.5) * 0.2, 0);
    } else {
      setRotationX(refs.armL, SEATED_ARM_ANGLE + Math.sin(time * 14) * 0.07);
      setRotationX(refs.armR, SEATED_ARM_ANGLE + Math.sin(time * 14 + Math.PI) * 0.07);
      if (refs.head.current) refs.head.current.rotation.set(0.12, 0, 0);
    }
    return;
  }

  if (pose === "talk") {
    setRotationX(refs.legL, SEATED_LEG_ANGLE);
    setRotationX(refs.legR, SEATED_LEG_ANGLE);
    setRotationX(refs.armL, 0);
    setRotationX(refs.armR, -1 + Math.sin(time * 5) * 0.25);
    setPositionY(refs.bob, Math.sin(time * 2) * 0.015);
    if (refs.head.current) refs.head.current.rotation.set(0, 0, Math.sin(time * 2) * 0.08);
    return;
  }

  setRotationX(refs.legL, 0);
  setRotationX(refs.legR, 0);
  setRotationX(refs.armL, Math.sin(time * 1.6) * 0.04);
  setRotationX(refs.armR, -Math.sin(time * 1.6) * 0.04);
  setPositionY(refs.bob, Math.sin(time * 2) * 0.015);
  if (refs.head.current) refs.head.current.rotation.set(0, Math.sin(time * 0.7) * 0.25, 0);
}
