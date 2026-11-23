"use client";

import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { MOUSE, PerspectiveCamera, Vector3 } from "three";
import type { AgentId } from "@/features/agents/definitions";
import { CUTAWAY_CAMERA_HEIGHT, WALL_HEIGHT, cameraBlockers } from "@/features/office/layout";
import type { Vec2 } from "@/features/office/movement";
import { clearDistance } from "@/features/office/scene/camera-collision";
import { overviewScale, verticalFovDeg } from "@/features/office/scene/camera-fit";
import { setCameraForward, setFirstPerson, type SceneRuntime } from "@/features/office/scene/scene-runtime";

export type CameraTarget =
  | { kind: "overview" }
  | { kind: "player" }
  | { kind: "agent"; agentId: AgentId }
  | { kind: "point"; point: Vec2 };

export type CameraCommand = { id: number; target: CameraTarget };

type CameraRigProps = {
  runtime: SceneRuntime;
  command: CameraCommand | null;
  onUserControl: () => void;
};

const OVERVIEW_OFFSET = new Vector3(0, 30, 20);
// Fokus overview sedikit ke selatan agar pintu masuk dan halaman depan ikut terlihat.
const OVERVIEW_FOCUS_Z = 4.5;
const FOCUS_OFFSET = new Vector3(0, 6.5, 7.5);
const FOCUS_HEIGHT = 1;
const LERP_RATE = 4;
const MIN_DISTANCE = 4;
const MAX_DISTANCE = 40;
// Kamera orang ketiga bergaya Roblox: tepat di belakang pundak avatar, bisa diputar dengan seret mouse (kiri atau kanan),
// di-zoom dari pandangan orang pertama sampai jauh, dan maju mendekat saat terhalang dinding.
const PLAYER_DISTANCE = 5.5;
const PLAYER_HEIGHT = 2.0;
const PLAYER_FOCUS_HEIGHT = 1.5;
const PLAYER_SEATED_FOCUS_HEIGHT = 1.25;
const PLAYER_MIN_DISTANCE = 0.5;
const PLAYER_MAX_DISTANCE = 18;
const FIRST_PERSON_DISTANCE = 1;
const CAMERA_WALL_MARGIN = 0.3;
const CAMERA_MIN_CLEAR_DISTANCE = 0.3;
const COLLISION_EPSILON = 0.02;
const PLAYER_FOLLOW_RATE = 2.5;
const SNAP_EPSILON = 0.02;
const CAMERA_BLOCKERS = cameraBlockers();

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// Kamera berada di belakang avatar, berlawanan dengan arah hadapnya.
function playerFollowOffset(heading: number): Vector3 {
  const yaw = heading + Math.PI;
  return new Vector3(Math.sin(yaw) * PLAYER_DISTANCE, PLAYER_HEIGHT, Math.cos(yaw) * PLAYER_DISTANCE);
}

function focusPointFor(target: CameraTarget, runtime: SceneRuntime): Vector3 {
  if (target.kind === "agent") {
    const position = runtime.agents[target.agentId].position;
    return new Vector3(position.x, FOCUS_HEIGHT, position.z);
  }
  if (target.kind === "point") {
    return new Vector3(target.point.x, 0, target.point.z);
  }
  if (target.kind === "overview") {
    return new Vector3(0, 0, OVERVIEW_FOCUS_Z);
  }
  return new Vector3(0, 0, 0);
}

// Kamera mengikuti target secara halus. Mode pemain mengikuti avatar dari belakang dan tetap bisa diputar mouse tanpa berpindah ke mode bebas.
export function CameraRig({ runtime, command, onUserControl }: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const modeRef = useRef<CameraTarget | "free">({ kind: "overview" });
  const snapRef = useRef(false);
  const draggingRef = useRef(false);
  const programmaticRef = useRef(false);
  const readyRef = useRef(false);
  const collisionRef = useRef({ userDistance: 0, applied: 0 });
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    if (command) {
      modeRef.current = command.target;
      snapRef.current = true;
    }
  }, [command]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }
    const firstFrame = !readyRef.current;
    readyRef.current = true;

    const { width, height } = state.size;
    const aspect = height > 0 ? width / height : 1;
    const fov = verticalFovDeg(aspect);
    if (state.camera instanceof PerspectiveCamera && state.camera.fov !== fov) {
      state.camera.fov = fov;
      state.camera.updateProjectionMatrix();
    }

    const mode = modeRef.current;
    const followingPlayer = mode !== "free" && mode.kind === "player";
    controls.minDistance = followingPlayer ? 0.05 : MIN_DISTANCE;
    controls.maxDistance = followingPlayer ? PLAYER_MAX_DISTANCE : MAX_DISTANCE;
    controls.enablePan = !followingPlayer;
    if (controls.mouseButtons) {
      controls.mouseButtons.RIGHT = followingPlayer ? MOUSE.ROTATE : MOUSE.PAN;
    }

    const t = firstFrame ? 1 : 1 - Math.exp(-delta * LERP_RATE);
    if (mode !== "free" && mode.kind === "player") {
      const player = runtime.player;
      const focusHeight = player.seatId === null ? PLAYER_FOCUS_HEIGHT : PLAYER_SEATED_FOCUS_HEIGHT;
      const focus = new Vector3(player.position.x, focusHeight, player.position.z);
      if (snapRef.current) {
        collisionRef.current.userDistance = 0;
        controls.target.lerp(focus, t);
        const desired = controls.target.clone().add(playerFollowOffset(player.heading));
        camera.position.lerp(desired, t);
        if (camera.position.distanceTo(desired) < SNAP_EPSILON) {
          snapRef.current = false;
        }
      } else {
        camera.position.add(focus.clone().sub(controls.target));
        controls.target.copy(focus);
        // Seperti Roblox, kamera tidak berputar sendiri saat berjalan dengan keyboard. Hanya berjalan ke titik klik
        // yang membuat kamera pelan-pelan berputar ke belakang avatar.
        if (player.goal !== null && !draggingRef.current) {
          const offset = camera.position.clone().sub(controls.target);
          const radius = Math.hypot(offset.x, offset.z);
          const current = Math.atan2(offset.x, offset.z);
          const desiredYaw = player.heading + Math.PI;
          const next = current + wrapAngle(desiredYaw - current) * (1 - Math.exp(-delta * PLAYER_FOLLOW_RATE));
          camera.position.set(
            controls.target.x + Math.sin(next) * radius,
            camera.position.y,
            controls.target.z + Math.cos(next) * radius,
          );
        }
      }
    } else if (mode !== "free") {
      const focus = focusPointFor(mode, runtime);
      const offset =
        mode.kind === "overview"
          ? OVERVIEW_OFFSET.clone().multiplyScalar(overviewScale(aspect, fov, OVERVIEW_OFFSET.length()))
          : FOCUS_OFFSET;
      controls.target.lerp(focus, t);
      const desired = controls.target.clone().add(offset);
      camera.position.lerp(desired, t);
    }

    programmaticRef.current = true;
    controls.update();
    programmaticRef.current = false;

    // Kamera orang ketiga: jarak pilihan pengguna dipertahankan, tetapi kamera maju mendekat bila ada dinding di antara
    // kamera dan avatar, lalu kembali menjauh setelah halangan hilang.
    const collision = collisionRef.current;
    if (followingPlayer && !snapRef.current) {
      const offset = camera.position.clone().sub(controls.target);
      const dist = offset.length();
      if (dist > 1e-6) {
        if (collision.userDistance === 0 || Math.abs(dist - collision.applied) > COLLISION_EPSILON) {
          collision.userDistance = Math.min(PLAYER_MAX_DISTANCE, Math.max(PLAYER_MIN_DISTANCE, dist));
        }
        const dir = offset.divideScalar(dist);
        const cameraAboveWalls = controls.target.y + dir.y * collision.userDistance > CUTAWAY_CAMERA_HEIGHT;
        const clear = cameraAboveWalls
          ? Infinity
          : clearDistance(controls.target, dir, collision.userDistance, CAMERA_BLOCKERS, WALL_HEIGHT);
        const applied = Math.max(CAMERA_MIN_CLEAR_DISTANCE, Math.min(collision.userDistance, clear - CAMERA_WALL_MARGIN));
        camera.position.copy(controls.target).addScaledVector(dir, applied);
        collision.applied = applied;
        setFirstPerson(runtime, applied < FIRST_PERSON_DISTANCE);
      }
    } else {
      collision.userDistance = 0;
      setFirstPerson(runtime, false);
    }
    setCameraForward(runtime, {
      x: controls.target.x - camera.position.x,
      z: controls.target.z - camera.position.z,
    });
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      maxPolarAngle={Math.PI / 2.05}
      onStart={() => {
        draggingRef.current = true;
        snapRef.current = false;
      }}
      onChange={() => {
        if (!draggingRef.current || programmaticRef.current) return;
        const mode = modeRef.current;
        if (mode !== "free" && mode.kind !== "player") {
          modeRef.current = "free";
          onUserControl();
        }
      }}
      onEnd={() => {
        draggingRef.current = false;
      }}
    />
  );
}
