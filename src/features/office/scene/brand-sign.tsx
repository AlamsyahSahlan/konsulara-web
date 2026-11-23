"use client";

import { Text, useTexture } from "@react-three/drei";
import type { ReactNode } from "react";

const FONT_BOLD = "/fonts/Poppins-Bold.ttf";
const FONT_REGULAR = "/fonts/Poppins-Regular.ttf";

type SignTextProps = {
  position: [number, number, number];
  size: number;
  color: string;
  bold?: boolean;
  anchorX?: "left" | "center" | "right";
  children: ReactNode;
};

// Teks papan nama berupa objek 3D sungguhan, sehingga tertutup dinding seperti benda lain (tidak menembus dinding seperti label HTML).
export function SignText({ position, size, color, bold = true, anchorX = "center", children }: SignTextProps) {
  return (
    <Text position={position} fontSize={size} color={color} font={bold ? FONT_BOLD : FONT_REGULAR} anchorX={anchorX} anchorY="middle">
      {children}
    </Text>
  );
}

// Logo Konsulara pada bidang datar yang menghadap sumbu +z lokal.
export function BrandLogo({ position, size }: { position: [number, number, number]; size: number }) {
  const texture = useTexture("/brand-mark.png");
  return (
    <mesh position={position}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}
