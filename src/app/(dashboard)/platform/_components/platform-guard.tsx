"use client";

import { Forbidden } from "@/components/forbidden";
import { isPlatformStaff } from "@/lib/platform";
import { useAuthStore } from "@/store/auth-store";

/** The platform screens are for LegalConnect's own staff; firm users get the sealed page. */
export function PlatformGuard({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  if (!isHydrated) return null;
  if (!isPlatformStaff(user)) {
    return (
      <Forbidden message="These screens are for LegalConnect's platform team." />
    );
  }
  return <>{children}</>;
}
