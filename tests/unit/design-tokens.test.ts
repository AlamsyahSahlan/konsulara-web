import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  fileURLToPath(new URL("../../src/app/globals.css", import.meta.url)),
  "utf8",
);

const tokens = new Map<string, string>();
for (const match of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)) {
  tokens.set(match[1], match[2]);
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const r = channel(parseInt(hex.slice(1, 3), 16));
  const g = channel(parseInt(hex.slice(3, 5), 16));
  const b = channel(parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function token(name: string): string {
  const value = tokens.get(name);
  if (!value) throw new Error(`Token --color-${name} tidak ditemukan di globals.css`);
  return value;
}

describe("design tokens", () => {
  it("menyediakan token yang dibutuhkan", () => {
    expect(tokens.size).toBeGreaterThan(20);
  });

  const textTokens = ["foreground", "muted", "brand-strong", "accent-strong", "success", "warning", "danger", "info"];
  const textBackgrounds = [
    "background",
    "surface",
    "surface-raised",
    "surface-muted",
    "brand-soft",
    "accent-soft",
    "success-soft",
    "warning-soft",
    "danger-soft",
    "info-soft",
  ];

  for (const text of textTokens) {
    for (const bg of textBackgrounds) {
      it(`teks ${text} di atas ${bg} memenuhi kontras WCAG AA 4.5:1`, () => {
        expect(contrast(token(text), token(bg))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  const solidPairs: Array<[string, string]> = [
    ["brand-foreground", "brand"],
    ["brand-foreground", "brand-hover"],
    ["accent-foreground", "accent"],
    ["accent-foreground", "accent-hover"],
    ["danger-solid-foreground", "danger-solid"],
    ["danger-solid-foreground", "danger-solid-hover"],
  ];

  for (const [text, bg] of solidPairs) {
    it(`teks ${text} di atas ${bg} memenuhi kontras WCAG AA 4.5:1`, () => {
      expect(contrast(token(text), token(bg))).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const bg of ["background", "surface"]) {
    it(`focus ring memenuhi kontras non-teks 3:1 di atas ${bg}`, () => {
      expect(contrast(token("focus"), token(bg))).toBeGreaterThanOrEqual(3);
    });
  }
});
