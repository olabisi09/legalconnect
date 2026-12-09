"use client";

import { Forbidden } from "@/components/forbidden";
import { canViewPayments } from "@/lib/platform";
import { useAuthStore } from "@/store/auth-store";
import { PaymentsSetup } from "./_components/payments-setup";

export default function PaymentsSetupPage() {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  if (!isHydrated) return null;
  if (!canViewPayments(user)) return <Forbidden />;
  return <PaymentsSetup />;
}
