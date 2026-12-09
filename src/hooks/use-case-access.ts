"use client";

import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { useAuthStore } from "@/store/auth-store";
import type { CaseDetail } from "@/types/case";

/** Access levels that can change a case (hearings, deadlines, edits, messages). */
export const WRITE_ACCESS = new Set(["FULL", "READ_WRITE"]);

/**
 * What the signed-in person can do on one case.
 * - canWrite: the backend lists EDIT only for people with write access on the case.
 * - canManageTeam: firm admins on any case; others when the backend lists ASSIGN.
 * - needsToJoin: a firm admin who isn't on the team: show the team controls and an
 *   "Add yourself to the team" prompt instead of the buttons that need a place on it.
 */
export function useCaseAccess(caseDetail: CaseDetail | undefined | null) {
  const { has } = usePermission();
  const myId = useAuthStore((s) => s.user?.id);
  const actions = caseDetail?.availableActions ?? [];
  const member = caseDetail?.team?.find((m) => m.userId === myId);
  const isFirmAdmin = has(P.ORGANIZATION_USER_INVITE);
  const canWrite = actions.includes("EDIT");
  return {
    myId,
    member,
    isFirmAdmin,
    canWrite,
    canManageTeam: isFirmAdmin || actions.includes("ASSIGN"),
    needsToJoin: !!caseDetail && isFirmAdmin && !member,
  };
}
