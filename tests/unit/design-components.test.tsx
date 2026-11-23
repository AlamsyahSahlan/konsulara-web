// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { AGENT_STATUS_ORDER, STATUS_LABEL } from "@/features/office/status-presentation";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("design system", () => {
  it.each(["sm", "md", "lg"] as const)("mendukung ukuran tombol %s", (size) => {
    render(<Button size={size}>Mulai</Button>);
    expect(screen.getByRole("button").className).toBe(buttonVariants({ size }));
  });

  it.each(AGENT_STATUS_ORDER)("menampilkan status %s dengan teks, bukan warna saja", (status) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(STATUS_LABEL[status])).toBeTruthy();
  });

  it("menyediakan judul, deskripsi dan tindakan halaman", () => {
    render(<PageHeader title="Tugas" description="Data simulasi" actions={<Button>Mulai</Button>} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tugas");
    expect(screen.getByText("Data simulasi")).toBeTruthy();
    expect(screen.getByRole("button")).toBeTruthy();
  });

  it("mempertahankan label, invalid dan disabled textarea", () => {
    render(<Textarea aria-label="Catatan" aria-invalid disabled defaultValue="Contoh" />);
    const input = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Catatan" });
    expect(input.value).toBe("Contoh");
    expect(input.disabled).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("membaca error dan menjalankan retry, bukan tombol kosong", () => {
    const retry = vi.fn();
    render(<ErrorState title="Gagal" description="Jaringan terputus" onRetry={retry} />);
    expect(screen.getByRole("alert").textContent).toContain("Jaringan terputus");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("notifikasi tetap tampil hingga ditutup pengguna", () => {
    const dismiss = vi.fn();
    render(<Toast message="Simulasi dimulai" onDismiss={dismiss} />);
    expect(screen.getByRole("status").textContent).toContain("Simulasi dimulai");
    fireEvent.click(screen.getByRole("button", { name: "Tutup notifikasi" }));
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it("tooltip muncul dengan fokus dan dapat ditutup Escape", () => {
    render(<Tooltip content="Hanya simulasi">Informasi</Tooltip>);
    const button = screen.getByRole("button");
    fireEvent.focus(button);
    expect(screen.getByRole("tooltip").id).toBe(button.getAttribute("aria-describedby"));
    fireEvent.keyDown(button, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerEnter(button);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerLeave(button);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("tabel memiliki caption dan region yang dapat difokuskan", () => {
    render(<Table caption="Kewenangan"><tbody><tr><th scope="row">Hapus</th><td>Tidak tersedia</td></tr></tbody></Table>);
    expect(screen.getByRole("table", { name: "Kewenangan" })).toBeTruthy();
    expect(screen.getByRole("region").tabIndex).toBe(0);
  });
});

describe("Tabs", () => {
  const items = [
    { id: "current", label: "Saat ini", content: <input aria-label="Catatan lokal" /> },
    { id: "future", label: "Rencana", content: "Belum tersedia" },
  ];

  it("mendukung panah, Home, End, roving focus dan panel terkait", () => {
    render(<Tabs label="Kewenangan" items={items} />);
    const [first, second] = screen.getAllByRole("tab");
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(second);
    expect(second.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").id).toBe(second.getAttribute("aria-controls"));
    fireEvent.keyDown(second, { key: "Home" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "End" });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: "ArrowRight" });
    expect(document.activeElement).toBe(first);
  });

  it("mempertahankan input panel saat berpindah tab", () => {
    render(<Tabs label="Kewenangan" items={items} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Tetap" } });
    fireEvent.click(screen.getByRole("tab", { name: "Rencana" }));
    fireEvent.click(screen.getByRole("tab", { name: "Saat ini" }));
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("Tetap");
  });
});

describe("Modal", () => {
  const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
  const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = true; },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = false; },
    });
  });
  afterEach(() => {
    cleanup();
    if (originalShow) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShow);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  it("memakai dialog modal native, menutup via Escape dan memulihkan fokus", () => {
    const close = vi.fn();
    const { rerender } = render(<><Button>Buka</Button><Modal open={false} title="Aturan" onClose={close}>Simulasi</Modal></>);
    const trigger = screen.getByRole("button", { name: "Buka" });
    trigger.focus();
    rerender(<><Button>Buka</Button><Modal open title="Aturan" onClose={close}>Simulasi</Modal></>);
    const dialog = screen.getByRole("dialog", { name: "Aturan" });
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(close).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Tutup dialog" }));
    expect(close).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(close).toHaveBeenCalledTimes(3);
    rerender(<><Button>Buka</Button><Modal open={false} title="Aturan" onClose={close}>Simulasi</Modal></>);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe("");
  });

  it("panel kiri menutup lewat backdrop tetapi dialog konfirmasi tengah tidak", () => {
    const close = vi.fn();
    const { rerender } = render(<Modal open title="Menu" placement="left" onClose={close}>Navigasi</Modal>);
    const dialog = screen.getByRole("dialog");
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 288, 600));
    fireEvent.click(dialog, { clientX: 20, clientY: 100 });
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(dialog, { clientX: 310, clientY: 100 });
    expect(close).toHaveBeenCalledOnce();
    rerender(<Modal open title="Konfirmasi" onClose={close}>Simpan</Modal>);
    fireEvent.click(dialog, { clientX: 310, clientY: 100 });
    expect(close).toHaveBeenCalledOnce();
  });
});
