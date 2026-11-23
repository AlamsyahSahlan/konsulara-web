// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ImplementationStatusBadge } from "@/components/feature/implementation-status-badge";

afterEach(() => {
  cleanup();
});

describe("Button", () => {
  it("menandai status loading dengan aria-busy dan menonaktifkan tombol", () => {
    render(<Button loading>Menyimpan</Button>);

    const button = screen.getByRole("button", { name: "Menyimpan" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  it("memakai type button secara default agar tidak men-submit form", () => {
    render(<Button>Klik</Button>);

    const button = screen.getByRole("button", { name: "Klik" }) as HTMLButtonElement;
    expect(button.getAttribute("type")).toBe("button");
  });
});

describe("Alert", () => {
  it("memakai role alert untuk kesalahan", () => {
    render(
      <Alert tone="error" title="Gagal">
        Coba lagi.
      </Alert>,
    );

    expect(screen.getByRole("alert").textContent).toContain("Gagal");
  });

  it("memakai role status untuk informasi", () => {
    render(<Alert title="Info">Keterangan</Alert>);

    expect(screen.getByRole("status").textContent).toContain("Keterangan");
  });
});

describe("ImplementationStatusBadge", () => {
  it("menampilkan label status yang jujur", () => {
    render(<ImplementationStatusBadge status="not_implemented" />);

    expect(screen.getByText("Belum diimplementasikan")).toBeTruthy();
  });
});
