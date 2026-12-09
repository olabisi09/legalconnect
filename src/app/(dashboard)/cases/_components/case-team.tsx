"use client";

import { useMemo, useState } from "react";
import {
  RiDeleteBinLine,
  RiGroupLine,
  RiShieldLine,
  RiUserAddLine,
  RiUserLine,
} from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useAddCaseTeamMember,
  useAssignStandingTeam,
  useFirmDirectory,
  useRemoveCaseTeamMember,
  useStandingTeams,
} from "@/hooks/features/use-cases";
import { useCaseAccess } from "@/hooks/use-case-access";
import { normalizeApiError } from "@/lib/error";
import { capitalize } from "@/lib/utils";
import type { DirectoryUser } from "@/lib/api";
import {
  CASE_ACCESS_LEVELS,
  CaseAccessLevel,
  CaseDetail,
  TEAM_ROLES,
  TeamRole,
} from "@/types/case";

const label = (v: string) => capitalize(v.replace(/_/g, " ").toLowerCase());

const ACCESS_HINT: Record<CaseAccessLevel, string> = {
  FULL: "Everything, including the team",
  READ_WRITE: "Work on the case: hearings, deadlines, documents, messages",
  LIMITED: "Some records only",
  READ_ONLY: "Can look, can't change anything",
};

export const personName = (u: DirectoryUser | undefined) =>
  u
    ? [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email
    : undefined;

/** Names for user IDs, from the firm directory every firm user can read. */
export function useNameFor() {
  const { data } = useFirmDirectory();
  return useMemo(() => {
    const byId = new Map((data?.data ?? []).map((u) => [u.id, u]));
    return (id: string | null | undefined) => (id ? byId.get(id) : undefined);
  }, [data]);
}

/**
 * Shown to a firm admin who isn't on the case's team: they can manage the team, but
 * hearings, deadlines and edits need a place on it.
 */
export function JoinTeamPrompt({ caseDetail }: { caseDetail: CaseDetail }) {
  const { myId } = useCaseAccess(caseDetail);
  const [open, setOpen] = useState(false);
  if (!myId) return null;
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium text-amber-900">
          You&apos;re not on this case&apos;s team
        </p>
        <p className="text-amber-800">
          As a firm admin you can manage the team. To add hearings or deadlines,
          send messages or change the case, add yourself to the team.
        </p>
      </div>
      <Button
        variant="outline"
        className="shrink-0 border-amber-300 bg-white"
        onClick={() => setOpen(true)}
      >
        <RiUserAddLine />
        Add yourself to the team
      </Button>
      <AddMemberDialog
        key={open ? "self-open" : "self-closed"}
        caseDetail={caseDetail}
        presetUserId={myId}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}

export function CaseTeam({ caseDetail }: { caseDetail: CaseDetail }) {
  const { canManageTeam } = useCaseAccess(caseDetail);
  const nameFor = useNameFor();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useRemoveCaseTeamMember();
  const assign = useAssignStandingTeam();
  const teams = useStandingTeams(canManageTeam);
  const standingTeams = teams.data?.data ?? [];
  const team = caseDetail.team ?? [];

  const removingName = removing
    ? (personName(nameFor(removing)) ?? "this person")
    : "";

  return (
    <div className="space-y-3">
      {canManageTeam ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {standingTeams.length ? (
            <NativeSelect
              size="default"
              aria-label="Copy a standing team onto this case"
              value=""
              disabled={assign.isPending}
              onChange={(e) => {
                const teamId = e.target.value;
                if (!teamId) return;
                setError(null);
                assign.mutate(
                  { caseId: caseDetail.id, teamId },
                  { onError: (err) => setError(normalizeApiError(err).message) },
                );
              }}
              className="h-8"
            >
              <NativeSelectOption value="">
                {assign.isPending ? "Adding team…" : "Add a standing team…"}
              </NativeSelectOption>
              {standingTeams.map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <RiUserAddLine />
            Add member
          </Button>
        </div>
      ) : null}

      {error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {team.length === 0 ? (
        <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">
          No team members assigned.
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {team.map((m) => {
            const person = nameFor(m.userId);
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                  <RiUserLine className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {personName(person) ?? (
                      <span className="font-mono text-xs text-muted-foreground">
                        {m.userId}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {label(m.teamRole)}
                    {person?.email ? ` · ${person.email}` : ""}
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs font-normal">
                  {label(m.accessLevel)} access
                </Badge>
                {m.ethicalWall ? (
                  <span className="flex items-center gap-1 text-xs text-red-700">
                    <RiShieldLine className="size-3.5" />
                    Ethical wall
                  </span>
                ) : null}
                {canManageTeam ? (
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove ${personName(person) ?? "member"}`}
                    onClick={() => {
                      setError(null);
                      setRemoving(m.userId);
                    }}
                  >
                    <RiDeleteBinLine />
                  </Button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <AddMemberDialog
        key={adding ? "open" : "closed"}
        caseDetail={caseDetail}
        open={adding}
        onOpenChange={setAdding}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove from the team?"
        description={`${removingName} will lose access to this case unless their role lets them see every case.`}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync({
              caseId: caseDetail.id,
              userId: removing!,
            });
          } catch (err) {
            setError(normalizeApiError(err).message);
          }
        }}
      />
    </div>
  );
}

function AddMemberDialog({
  caseDetail,
  presetUserId,
  open,
  onOpenChange,
}: {
  caseDetail: CaseDetail;
  /** Adding yourself: the person is fixed. */
  presetUserId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, isLoading } = useFirmDirectory(open);
  const add = useAddCaseTeamMember();
  const onTeam = new Set((caseDetail.team ?? []).map((m) => m.userId));
  const people = (data?.data ?? []).filter((u) => !onTeam.has(u.id));
  const [userId, setUserId] = useState(presetUserId ?? "");
  const [teamRole, setTeamRole] = useState<TeamRole>(
    presetUserId ? "SUPERVISING" : "ASSOCIATE",
  );
  const [accessLevel, setAccessLevel] = useState<CaseAccessLevel>(
    presetUserId ? "FULL" : "READ_WRITE",
  );
  const [error, setError] = useState<string | null>(null);
  const me = presetUserId
    ? (data?.data ?? []).find((u) => u.id === presetUserId)
    : undefined;

  const submit = () => {
    if (!userId) {
      setError("Choose who to add.");
      return;
    }
    setError(null);
    add.mutate(
      { caseId: caseDetail.id, userId, teamRole, accessLevel },
      {
        onSuccess: () => onOpenChange(false),
        onError: (err) => setError(normalizeApiError(err).message),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {presetUserId ? "Add yourself to the team" : "Add a team member"}
          </DialogTitle>
          <DialogDescription>
            {caseDetail.caseNumber} · {caseDetail.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="team-person">Person</Label>
            {presetUserId ? (
              <p className="text-sm">
                {personName(me) ?? "You"}
                {me?.email ? (
                  <span className="text-muted-foreground"> · {me.email}</span>
                ) : null}
              </p>
            ) : (
              <NativeSelect
                id="team-person"
                className="w-full"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                disabled={isLoading}
              >
                <NativeSelectOption value="">
                  {isLoading
                    ? "Loading people…"
                    : people.length
                      ? "Choose a person"
                      : "Everyone is already on the team"}
                </NativeSelectOption>
                {people.map((u) => (
                  <NativeSelectOption key={u.id} value={u.id}>
                    {personName(u)}
                    {u.role ? ` (${label(u.role)})` : ""}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-role">Role on the case</Label>
            <NativeSelect
              id="team-role"
              className="w-full"
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value as TeamRole)}
            >
              {TEAM_ROLES.map((r) => (
                <NativeSelectOption key={r} value={r}>
                  {label(r)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="team-access">Access</Label>
            <NativeSelect
              id="team-access"
              className="w-full"
              value={accessLevel}
              onChange={(e) =>
                setAccessLevel(e.target.value as CaseAccessLevel)
              }
            >
              {CASE_ACCESS_LEVELS.map((a) => (
                <NativeSelectOption key={a} value={a}>
                  {label(a)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">
              {ACCESS_HINT[accessLevel]}
            </p>
          </div>
          {error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={add.isPending}
          >
            Cancel
          </Button>
          <AppButton
            type="button"
            loading={add.isPending}
            loadingText="Adding…"
            onClick={submit}
          >
            <RiGroupLine />
            {presetUserId ? "Add me" : "Add to team"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
