// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { OfficeWorkspace } from "@/features/office/ui/office-workspace";
import { OfficeSimulationProvider } from "@/features/office/office-provider";
import { SEAT_BY_ID } from "@/features/office/layout";
import type { OfficeCanvasProps } from "@/features/office/scene/office-canvas";

const scene = vi.hoisted(() => ({
  supported: true,
  props: null as OfficeCanvasProps | null,
}));
vi.mock("@/features/office/webgl-support", () => ({ isWebGLSupported: () => scene.supported }));
vi.mock("next/dynamic", () => ({
  default: () => function MockCanvas(props: OfficeCanvasProps) {
    scene.props = props;
    return <button onClick={props.onContextLost}>Simulasikan context lost</button>;
  },
}));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

beforeEach(() => { scene.supported = true; scene.props = null; });
afterEach(cleanup);

function mountOffice() {
  return render(<OfficeSimulationProvider><OfficeWorkspace /></OfficeSimulationProvider>);
}

it("fallback WebGL mempertahankan daftar agen dan menonaktifkan kamera", () => {
  scene.supported = false;
  mountOffice();
  expect(screen.getByText("WebGL tidak tersedia")).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Seluruh kantor" }).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Daftar agen" }));
  fireEvent.click(screen.getByRole("button", { name: "Lihat detail DIKA Diagnosa" }));
  expect(screen.getByRole("heading", { name: "DIKA Diagnosa" })).toBeTruthy();
});

it("E memilih agen dekat, tidak dipicu oleh pengulangan atau isian, Escape menutup", () => {
  mountOffice();
  const props = scene.props;
  expect(props).not.toBeNull();
  if (!props) throw new Error("Canvas belum siap");
  props.runtime.player.position = { ...props.runtime.agents.analytics.position };
  fireEvent.keyDown(window, { code: "KeyE", repeat: true });
  expect(screen.queryByRole("heading", { name: "CHIKA Chat" })).toBeNull();
  const input = document.createElement("input");
  document.body.append(input);
  try {
    fireEvent.keyDown(input, { code: "KeyE" });
    expect(screen.queryByRole("heading", { name: "CHIKA Chat" })).toBeNull();
  } finally { input.remove(); }
  fireEvent.keyDown(window, { code: "KeyE" });
  expect(screen.getByRole("heading", { name: "CHIKA Chat" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("heading", { name: "CHIKA Chat" })).toBeNull();
});

it("E duduk di kursi terdekat dan E lagi berdiri tanpa membuka detail agen", () => {
  mountOffice();
  const props = scene.props;
  if (!props) throw new Error("Canvas belum siap");
  const seat = SEAT_BY_ID.get("meeting-1");
  if (!seat) throw new Error("Kursi tidak ditemukan");
  props.runtime.player.position = { ...seat.exit };
  fireEvent.keyDown(window, { code: "KeyE" });
  expect(props.runtime.player.seatId).toBe("meeting-1");
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  fireEvent.keyDown(window, { code: "KeyE" });
  expect(props.runtime.player.seatId).toBeNull();
});

it("context lost menampilkan error dan tombol muat ulang memasang ulang scene", () => {
  mountOffice();
  fireEvent.click(screen.getByRole("button", { name: "Simulasikan context lost" }));
  expect(screen.getByRole("alert").textContent).toContain("Tampilan 3D berhenti");
  fireEvent.click(screen.getByRole("button", { name: "Muat ulang kantor" }));
  expect(screen.queryByText("Tampilan 3D berhenti")).toBeNull();
  expect(screen.getByRole("button", { name: "Simulasikan context lost" })).toBeTruthy();
});

it("menampilkan urutan langkah agen di bagian atas dan mengarahkan kamera saat langkah diklik", () => {
  mountOffice();
  const nav = screen.getByRole("navigation", { name: "Urutan alur kerja agen" });
  const buttons = Array.from(nav.querySelectorAll("button"));
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
    "Langkah 1: CHIKA (Chat Awal)",
    "Langkah 2: DIKA (Diagnosa)",
    "Langkah 3: ARA (Pengarah)",
    "Langkah 4: JADI (Jadwal)",
    "Langkah 5: LAPA (Ringkasan & PDF)",
    "Langkah 6: PROMA (Promosi Konsultan)",
  ]);
  fireEvent.click(buttons[1]);
  expect(buttons[1].getAttribute("aria-current")).toBe("step");
  expect(screen.getByRole("heading", { name: "DIKA Diagnosa" })).toBeTruthy();
  expect(scene.props?.cameraCommand.target).toEqual({ kind: "agent", agentId: "research" });
  expect(screen.queryByRole("link", { name: "Lihat detail agen" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Lihat tugas terkait" })).toBeNull();
  expect(screen.getByRole("link", { name: "Buka Cek Masalah" }).getAttribute("href")).toBe("/cek-masalah");
});

it("memfilter daftar agen di laci tidak menghilangkan karakter agen lain di kantor 3D", () => {
  mountOffice();
  fireEvent.click(screen.getByRole("button", { name: "Daftar agen" }));
  fireEvent.click(screen.getByRole("button", { name: "Berkolaborasi" }));
  expect(screen.getByText("Menampilkan 1 dari 6 agen di daftar")).toBeTruthy();
  expect(scene.props?.visibleAgentIds.size).toBe(6);
});
