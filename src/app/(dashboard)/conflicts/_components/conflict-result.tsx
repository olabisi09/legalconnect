"use client";

import { useState } from "react";
import Link from "next/link";
import { RiCheckboxCircleLine, RiErrorWarningLine, RiInformationLine, RiLockLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useOverrideConflict } from "@/hooks/features/use-conflicts";
import { usePermission } from "@/hooks/use-permission";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { ConflictCheck, ConflictMatch, ConflictStatus } from "@/types/conflict";

export const STATUS_TEXT: Record<ConflictStatus, string> = {
  CLEARED: "Cleared",
  CONFLICTED: "Conflict found",
  OVERRIDDEN: "Overridden",
};

export function ConflictStatusBadge({ status }: { status: ConflictStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "CLEARED" && "border-green-200 bg-green-50 text-green-800",
        status === "CONFLICTED" && "border-red-200 bg-red-50 text-red-700",
        status === "OVERRIDDEN" && "border-amber-200 bg-amber-50 text-amber-800",
      )}
    >
      {STATUS_TEXT[status]}
    </Badge>
  );
}

const SEVERITY = {
  DIRECT: { label: "Direct conflict", className: "border-red-200 bg-red-50", icon: RiErrorWarningLine, tone: "text-red-700" },
  POTENTIAL: { label: "Worth checking", className: "border-amber-200 bg-amber-50", icon: RiErrorWarningLine, tone: "text-amber-800" },
  INFO: { label: "Same side", className: "border-border bg-muted/30", icon: RiInformationLine, tone: "text-muted-foreground" },
} as const;

const SEARCHED_AS = { CLIENT: "the client", OPPOSING_PARTY: "an opposing party", CASE_TITLE: "the case title" };
const roleText = (r: string | null) => (r ? r.replace(/_/g, " ").toLowerCase() : "party");

function MatchRow({ m }: { m: ConflictMatch }) {
  const s = SEVERITY[m.severity] ?? SEVERITY.POTENTIAL;
  const Icon = s.icon;
  return (
    <li className={cn("rounded-md border px-3 py-2.5 text-sm", s.className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Icon className={cn("size-4", s.tone)} />
        <span className={cn("font-medium", s.tone)}>{s.label}</span>
        <span className="text-xs text-muted-foreground">· score {m.matchScore}</span>
      </div>
      {m.restricted ? (
        <p className="mt-1 flex items-center gap-1.5 text-[13px]">
          <RiLockLine className="size-3.5" />
          A match on a case you&apos;re walled off from. Ask a partner or the firm&apos;s admin.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[13px]">
            <span className="font-medium">{m.searchedName}</span> (searched as {SEARCHED_AS[m.searchedAs]})
            {m.matchedPartyName ? (
              <>
                {" "}matches <span className="font-medium">{m.matchedPartyName}</span>, {roleText(m.matchedPartyRole)}
              </>
            ) : null}{" "}
            on{" "}
            {m.existingCaseId ? (
              <Link href={`/cases/${m.existingCaseId}`} className="underline">
                {m.caseNumber} · {m.caseTitle}
              </Link>
            ) : (
              `${m.caseNumber ?? ""} ${m.caseTitle ?? "a case"}`
            )}
            {m.caseStatus ? <span className="text-muted-foreground"> ({m.caseStatus.toLowerCase()})</span> : null}
          </p>
          {m.matchReason ? <p className="text-xs text-muted-foreground">{m.matchReason}</p> : null}
        </>
      )}
    </li>
  );
}

/** A check's verdict, its matches (DIRECT first, as the backend sorts them) and the override. */
export function ConflictResult({
  check,
  onOpenCase,
}: {
  check: ConflictCheck;
  /** Open a new case linked to this check (only once it's cleared or overridden). */
  onOpenCase?: () => void;
}) {
  const { has } = usePermission();
  const override = useOverrideConflict();
  const [reason, setReason] = useState("");
  const [overriding, setOverriding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = check.matches ?? [];
  const usable = check.status === "CLEARED" || check.status === "OVERRIDDEN";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {check.status === "CLEARED" ? (
            <RiCheckboxCircleLine className="size-5 text-green-700" />
          ) : (
            <RiErrorWarningLine className={cn("size-5", check.status === "CONFLICTED" ? "text-red-700" : "text-amber-700")} />
          )}
          <ConflictStatusBadge status={check.status} />
          {check.counts ? (
            <span className="text-xs text-muted-foreground">
              {check.counts.direct} direct · {check.counts.potential} to check · {check.counts.info} same side
            </span>
          ) : null}
        </div>
        {usable && onOpenCase ? (
          <Button size="sm" onClick={onOpenCase}>
            Open a case with this check
          </Button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Run by {check.createdBy?.name ?? "someone"} on {formatDateTimeString(check.createdAt)}
        {check.clientName ? ` · client ${check.clientName}` : ""}
        {check.opposingParties?.length ? ` · against ${check.opposingParties.map((p) => p.name).join(", ")}` : ""}
      </p>

      {check.status === "OVERRIDDEN" ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          Overridden by {check.overriddenBy?.name ?? "an admin"}
          {check.overriddenAt ? ` on ${formatDateTimeString(check.overriddenAt)}` : ""}: {check.overrideReason}
        </div>
      ) : null}

      {matches.length ? (
        <ul className="space-y-2">
          {matches.map((m) => (
            <MatchRow key={m.id} m={m} />
          ))}
        </ul>
      ) : check.status === "CLEARED" ? (
        <p className="text-sm text-muted-foreground">No matches against any party on the firm&apos;s cases, open or closed.</p>
      ) : null}

      {check.status === "CONFLICTED" ? (
        has(P.CONFLICT_OVERRIDE) ? (
          overriding ? (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Override this conflict</p>
              <p className="text-xs text-muted-foreground">
                Say why it&apos;s safe to go ahead (for example, informed consent from both clients). It&apos;s recorded with your name in the audit log.
              </p>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" maxLength={2000} />
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setOverriding(false)}>
                  Cancel
                </Button>
                <AppButton
                  size="sm"
                  loading={override.isPending}
                  loadingText="Overriding…"
                  disabled={!reason.trim()}
                  onClick={() => {
                    setError(null);
                    override.mutate(
                      { id: check.id, reason: reason.trim() },
                      {
                        onSuccess: () => setOverriding(false),
                        onError: (err) => {
                          const e = normalizeApiError(err);
                          setError(
                            e.errorCode === "OVERRIDE_REASON_REQUIRED"
                              ? "Give a reason for the override."
                              : e.errorCode === "NOTHING_TO_OVERRIDE"
                                ? "This check has no conflict to override any more."
                                : e.message,
                          );
                        },
                      },
                    );
                  }}
                >
                  Override
                </AppButton>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setOverriding(true)}>
              Override with a reason
            </Button>
          )
        ) : (
          <p className="text-xs text-muted-foreground">
            A case can&apos;t be opened against this check. A firm admin can override it with a reason.
          </p>
        )
      ) : null}
    </div>
  );
}
