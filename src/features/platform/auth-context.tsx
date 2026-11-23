"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { api } from "@/features/platform/api-client";
import { clearCart } from "@/features/sinara/cart";

export type Role = "pebisnis" | "konsultan" | "admin";
export type AuthUser = { id: string; email: string; name: string; phone: string | null; role: Role; createdAt: string };

type AuthState = {
  user: AuthUser | null;
  unread: number;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: AuthUser | null; unread: number }>("/api/auth/me");
      setUser(data.user);
      setUnread(data.unread);
    } catch {
      setUser(null);
      setUnread(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<{ user: AuthUser | null; unread: number }>("/api/auth/me")
      .then((data) => { if (active) { setUser(data.user); setUnread(data.unread); } })
      .catch(() => { if (active) { setUser(null); setUnread(0); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Jumlah notifikasi belum dibaca disegarkan berkala selama pengguna masuk.
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => { void refresh(); }, 60000);
    return () => window.clearInterval(timer);
  }, [user, refresh]);

  const logout = useCallback(async () => {
    try { await api("/api/auth/logout", { method: "POST", body: {} }); } catch { /* sesi tetap dianggap berakhir di klien */ }
    clearCart();
    setUser(null);
    setUnread(0);
  }, []);

  const value = useMemo<AuthState>(() => ({
    user, unread, loading, refresh, logout,
    setUser: (next) => { setUser(next); if (!next) setUnread(0); },
  }), [user, unread, loading, refresh, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return context;
}

export const ROLE_LABEL: Record<Role, string> = { pebisnis: "Pebisnis", konsultan: "Konsultan", admin: "Admin" };
