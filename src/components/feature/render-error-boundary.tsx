"use client";

import { Component, type ReactNode } from "react";

export type RenderErrorBoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
};

type RenderErrorBoundaryState = {
  hasError: boolean;
};

// Menangkap error render dari subtree (mis. scene three.js) agar bagian halaman lain tetap berfungsi.
export class RenderErrorBoundary extends Component<RenderErrorBoundaryProps, RenderErrorBoundaryState> {
  state: RenderErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RenderErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("Render komponen gagal:", error.name);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
