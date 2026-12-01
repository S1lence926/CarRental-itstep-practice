import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthTokens, AuthUser } from "../types/auth";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  setSession: (session: AuthTokens) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setSession: (session) => set({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        user: session.user,
      }),
      clearSession: () => set({
        accessToken: null,
        refreshToken: null,
        user: null,
      }),
    }),
    { name: "carrental-auth" },
  ),
);
