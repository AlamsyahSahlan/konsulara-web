// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PerspectiveCamera, Vector3 } from "three";
import { CameraRig } from "@/features/office/scene/camera-rig";
import { createSceneRuntime } from "@/features/office/scene/scene-runtime";

type ControlsProps = { onStart: () => void; onChange: () => void; onEnd: () => void };
type Frame = (state: { size: { width: number; height: number }; camera: PerspectiveCamera }, dt: number) => void;
const harness = vi.hoisted(() => ({
  frame: null as Frame | null,
  camera: null as PerspectiveCamera | null,
  props: null as ControlsProps | null,
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: Frame) => { harness.frame = callback; },
  useThree: (selector: (state: { camera: PerspectiveCamera | null }) => unknown) => selector({ camera: harness.camera }),
}));
vi.mock("@react-three/drei", async () => {
  const { forwardRef, useImperativeHandle } = await import("react");
  return {
    OrbitControls: forwardRef(function MockControls(props: ControlsProps, ref) {
      harness.props = props;
      useImperativeHandle(ref, () => ({
        target: new Vector3(), minDistance: 0, maxDistance: 40,
        update: () => props.onChange(),
      }));
      return <button onPointerDown={props.onStart} onPointerMove={props.onChange} onPointerUp={props.onEnd}>Orbit</button>;
    }),
  };
});
afterEach(cleanup);

it("kamera orang ketiga mengikuti perpindahan pemain tanpa mengubah jarak zoom", () => {
  const camera = new PerspectiveCamera();
  harness.camera = camera;
  const runtime = createSceneRuntime({
    manager: "idle", research: "idle", analytics: "idle",
    marketing: "idle", document: "idle", review: "idle",
  });
  render(<CameraRig runtime={runtime} command={{ id: 1, target: { kind: "player" } }} onUserControl={vi.fn()} />);
  act(() => harness.frame?.({ size: { width: 1280, height: 800 }, camera }, 1 / 60));
  const before = camera.position.clone();
  runtime.player.position = { x: runtime.player.position.x + 2, z: runtime.player.position.z - 1 };
  act(() => harness.frame?.({ size: { width: 1280, height: 800 }, camera }, 1 / 60));
  expect(camera.position.x - before.x).toBeCloseTo(2);
  expect(camera.position.z - before.z).toBeCloseTo(-1);
  expect(camera.position.y).toBeCloseTo(before.y);
});

it("perubahan programatis tidak mengaktifkan kamera manual; drag pengguna mengaktifkannya", () => {
  const camera = new PerspectiveCamera();
  harness.camera = camera;
  const onUser = vi.fn();
  const runtime = createSceneRuntime({
    manager: "idle", research: "idle", analytics: "idle",
    marketing: "idle", document: "idle", review: "idle",
  });
  render(<CameraRig runtime={runtime} command={{ id: 1, target: { kind: "overview" } }} onUserControl={onUser} />);
  act(() => {
    for (let i = 0; i < 180; i++) {
      harness.frame?.({ size: { width: 1280, height: 800 }, camera }, 1 / 60);
      harness.props?.onChange();
    }
  });
  expect(onUser).not.toHaveBeenCalled();
  const controls = screen.getByRole("button", { name: "Orbit" });
  fireEvent.pointerDown(controls);
  expect(onUser).not.toHaveBeenCalled();
  fireEvent.pointerMove(controls);
  fireEvent.pointerUp(controls);
  expect(onUser).toHaveBeenCalledOnce();
});
