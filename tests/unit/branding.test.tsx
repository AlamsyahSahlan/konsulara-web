// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Brand, BRAND_NAME } from "@/components/brand";
import HomePage, { metadata } from "@/app/page";
import { AGENTS } from "@/features/agents/definitions";

afterEach(cleanup);

it("wordmark desktop dan compact memiliki nama aksesibel yang sama", () => {
  render(<><Link href="/"><Brand /></Link><Link href="/"><Brand compact /></Link></>);
  expect(screen.getAllByRole("link", { name: BRAND_NAME })).toHaveLength(2);
  expect(screen.queryByRole("img")).toBeNull();
});

it("beranda menjelaskan alur Cek Masalah ke konsultan tanpa mengklaim AI atau konsultan nyata", () => {
  expect(metadata.title).toEqual({ absolute: "Konsulara | Cek Masalah Bisnis dan Temukan Konsultan" });
  render(<HomePage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Masalah usaha? Selesaikan bersama konsultan yang tepat.");
  for (const label of ["Cek Masalah", "Buat Janji", "Chat Konsultan", "Jasa Konsultan"]) expect(screen.getAllByRole("link", { name: new RegExp(`^${label}`) }).length).toBeGreaterThan(0);
  expect(screen.getByRole("heading", { name: "Artikel Bisnis Terkini untuk Anda" })).toBeTruthy();
  const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
  for (const href of ["/cek-masalah", "/chat", "/konsultan", "/masalah", "/artikel", "/komunitas", "/jasa", "/portal-konsultan"]) expect(hrefs).toContain(href);
  expect(hrefs).toContain("/konsultan?bidang=keuangan");
  expect(hrefs).toContain("/masalah/omzet-turun");
  expect(hrefs.some((href) => href?.startsWith("/alat"))).toBe(false);
  expect(screen.getByText(/Agen MOCK/)).toBeTruthy();
  expect(screen.getByText(/Profil bertanda "Profil contoh" adalah data fiktif untuk mencoba alur/)).toBeTruthy();
  expect(screen.getByText(/Bukan jaminan hasil usaha/)).toBeTruthy();
  expect(screen.getByText(/Ulasan berikut ditulis sebagai contoh/)).toBeTruthy();
  expect(screen.getAllByText("Contoh").length).toBeGreaterThanOrEqual(3);
  expect(screen.getByRole("heading", { name: "Pertanyaan yang sering diajukan" })).toBeTruthy();
  expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain("SearchAction");
  expect(AGENTS.map((agent) => agent.name)).toEqual(["ARA Pengarah", "DIKA Diagnosa", "CHIKA Chat", "PROMA Promosi", "LAPA Laporan", "JADI Jadwal"]);
  for (const agent of AGENTS) expect(screen.getByRole("heading", { name: agent.name })).toBeTruthy();
});

it("logo unduhan dan ikon perangkat tersedia dalam ukuran yang benar", () => {
  const svg = readFileSync(join(process.cwd(), "public", "brand-mark.svg"), "utf8");
  expect(svg).toContain('viewBox="0 0 64 64"');
  const png = readFileSync(join(process.cwd(), "public", "brand-mark.png"));
  expect(png.readUInt32BE(16)).toBe(512);
  expect(png.readUInt32BE(20)).toBe(512);
  const apple = readFileSync(join(process.cwd(), "src", "app", "apple-icon.png"));
  expect(apple.readUInt32BE(16)).toBe(180);
  const ico = readFileSync(join(process.cwd(), "src", "app", "favicon.ico"));
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(4);
  for (const [index, size] of [32, 48, 64, 256].entries()) {
    const entry = 6 + index * 16;
    const offset = ico.readUInt32LE(entry + 12);
    expect(ico.readUInt8(entry)).toBe(size === 256 ? 0 : size);
    expect(ico.readUInt32BE(offset + 16)).toBe(size);
  }
});
