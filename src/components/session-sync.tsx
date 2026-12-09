"use client";

import { useEffect } from "react";
import { accountAPI } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";

/**
 * The signed-in user is saved in the browser at sign-in, and token refreshes happen on the server,
 * so the saved copy goes stale (a role or permission change, a new platformRole field). Once per
 * page load, replace it with the backend's current GET /auth/me.
 */
export function SessionSync() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasUser = useAuthStore((s) => Boolean(s.user));

  useEffect(() => {
    if (!isHydrated || !hasUser) return;
    let cancelled = false;
    accountAPI
      .me()
      .then((me) => {
        if (!cancelled && me) useAuthStore.getState().setUser(me);
      })
      // A 401 is handled by the API client (sign-out); anything else keeps the saved copy.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isHydrated, hasUser]);

  return null;
}
