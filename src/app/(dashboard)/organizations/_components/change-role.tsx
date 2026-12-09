"use client";

import { useState } from "react";
import { RiLoader4Line } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpdateUserRole } from "@/hooks/features/use-team";
import { OrgRole } from "@/types/auth";
import { TeamMember } from "@/types/user";
import { useRoles } from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";

export function ChangeRoleDialog({
  member,
  open,
  onOpenChange,
}: Readonly<{
  member: TeamMember;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const changeRole = useUpdateUserRole();
  // Only the roles this admin may give (a SUPER_ADMIN is given only by a super admin).
  const { data: roles } = useRoles(open);
  const options = (roles ?? []).filter((r) => r.assignable || r.role === member.role);
  const chosen = roles?.find((r) => r.role === role);
  const [role, setRole] = useState<OrgRole>(member.role as OrgRole);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    try {
      await changeRole.mutateAsync({ id: member.id, role });
      onOpenChange(false);
    } catch (e) {
      setError(normalizeApiError(e).message || "Couldn't update the role. Try again.");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setError(null);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-newsreader text-xl font-medium">
            Change role
          </DialogTitle>
          <DialogDescription>
            {member.firstName} {member.lastName} — {member.email}
          </DialogDescription>
        </DialogHeader>

        <Select value={role} onValueChange={(v) => setRole(v as OrgRole)}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select a role" />
          </SelectTrigger>
          <SelectContent>
            {options.map((r) => (
              <SelectItem key={r.role} value={r.role} disabled={!r.assignable}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {chosen ? (
          <p className="text-xs text-muted-foreground">{chosen.description}</p>
        ) : null}

        {error ? <p className="text-sm text-lc-stamp">{error}</p> : null}

        <DialogFooter className="pt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={changeRole.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={changeRole.isPending || role === member.role}
            className="bg-primary text-primary-foreground hover:bg-lc-stamp-dark"
          >
            {changeRole.isPending ? (
              <RiLoader4Line className="h-4 w-4 animate-spin" />
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
