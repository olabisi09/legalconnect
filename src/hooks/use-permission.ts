"use client";

import { hasPermission, Permission } from "@/lib/permissions";
import { useAuthStore } from "@/store/auth-store";

// One shared empty list: a new [] on every call makes the store think the
// value changed each render ("getServerSnapshot should be cached").
const NO_PERMISSIONS: Permission[] = [];

export function usePermission() {
  const permissions = useAuthStore((s) => s.user?.permissions ?? NO_PERMISSIONS);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  return {
    has: (code: Permission | Permission[]) => hasPermission(permissions, code),
    hasAny: (codes: Permission[]) =>
      codes.some((code) => hasPermission(permissions, code)),
    hasAll: (codes: Permission[]) =>
      codes.every((code) => hasPermission(permissions, code)),
    isReady: isHydrated,
  };
}
