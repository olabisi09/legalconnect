"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useChangePlatformRole,
  useInvitePlatformStaff,
  usePlatformStaff,
  useRemovePlatformStaff,
} from "@/hooks/features/use-settings";
import { normalizeApiError } from "@/lib/error";
import { useAuthStore } from "@/store/auth-store";
import type { PlatformRole, PlatformStaff } from "@/types/settings";

const ROLES: { value: PlatformRole; label: string; text: string }[] = [
  { value: "PLATFORM_ADMIN", label: "Admin", text: "Everything, including staff and platform settings" },
  { value: "PLATFORM_SUPPORT", label: "Support", text: "Helps firms: payment applications, firm status" },
  { value: "PLATFORM_AUDITOR", label: "Auditor", text: "Read-only, for reviews and audits" },
];
const roleLabel = (r: PlatformRole) => ROLES.find((x) => x.value === r)?.label ?? r;

function when(value: string | null) {
  if (!value) return "Never signed in";
  return `Last sign-in ${new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

function RoleButtons({ value, onChange }: { value: PlatformRole; onChange: (r: PlatformRole) => void }) {
  return (
    <div className="grid gap-1.5">
      {ROLES.map((r) => (
        <label
          key={r.value}
          className={`flex cursor-pointer items-start gap-2 rounded-[3px] border px-3 py-2 text-[13px] ${value === r.value ? "border-primary bg-primary/5" : "border-border"}`}
        >
          <input
            type="radio"
            name="platform-role"
            className="mt-0.5"
            checked={value === r.value}
            onChange={() => onChange(r.value)}
          />
          <span>
            <span className="block font-medium">{r.label}</span>
            <span className="block text-xs text-muted-foreground">{r.text}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function StaffTab() {
  const me = useAuthStore((s) => s.user);
  const isAdmin = me?.platformRole === "PLATFORM_ADMIN";
  const { data: staff, isLoading } = usePlatformStaff();
  const invite = useInvitePlatformStaff();
  const changeRole = useChangePlatformRole();
  const remove = useRemovePlatformStaff();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState({ email: "", firstName: "", lastName: "" });
  const [inviteRole, setInviteRole] = useState<PlatformRole>("PLATFORM_SUPPORT");
  const [editing, setEditing] = useState<PlatformStaff | null>(null);
  const [editRole, setEditRole] = useState<PlatformRole>("PLATFORM_SUPPORT");
  const [toRemove, setToRemove] = useState<PlatformStaff | null>(null);

  const people = (staff ?? []).filter((p) => p.platformRole !== "ORG_USER");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          LegalConnect&apos;s own team. {isAdmin ? "" : "Only platform admins can change this list."}
        </p>
        {isAdmin ? (
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            Invite staff
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="divide-y divide-border rounded-[3px] border border-border">
          {people.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
              <div className="min-w-0">
                <p className="font-medium">
                  {p.firstName} {p.lastName}
                  {p.id === me?.id ? <span className="ml-1.5 text-xs text-muted-foreground">(you)</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.email} · {roleLabel(p.platformRole)} ·{" "}
                  {p.status === "PENDING_VERIFICATION" ? "Invitation not accepted yet" : when(p.lastLoginAt)}
                </p>
              </div>
              {isAdmin && p.id !== me?.id ? (
                <div className="flex shrink-0 gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setEditRole(p.platformRole);
                      setEditing(p);
                    }}
                  >
                    Change role
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setToRemove(p)}
                  >
                    Remove
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite platform staff</DialogTitle>
            <DialogDescription>They get an email with a link to set their password.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="ps-email">Email</Label>
              <Input
                id="ps-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ps-first">First name</Label>
                <Input
                  id="ps-first"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ps-last">Last name</Label>
                <Input
                  id="ps-last"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </div>
            </div>
            <RoleButtons value={inviteRole} onChange={setInviteRole} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <AppButton
              loading={invite.isPending}
              loadingText="Sending…"
              disabled={!form.email.trim() || !form.firstName.trim() || !form.lastName.trim()}
              onClick={async () => {
                await invite.mutateAsync({
                  email: form.email.trim(),
                  firstName: form.firstName.trim(),
                  lastName: form.lastName.trim(),
                  platformRole: inviteRole,
                });
                toast.success(`Invitation sent to ${form.email.trim()}`);
                setForm({ email: "", firstName: "", lastName: "" });
                setInviteOpen(false);
              }}
            >
              Send invitation
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change role</DialogTitle>
            <DialogDescription>
              {editing?.firstName} {editing?.lastName} · {editing?.email}
            </DialogDescription>
          </DialogHeader>
          <RoleButtons value={editRole} onChange={setEditRole} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <AppButton
              loading={changeRole.isPending}
              loadingText="Saving…"
              disabled={editRole === editing?.platformRole}
              onClick={async () => {
                if (!editing) return;
                await changeRole.mutateAsync({ userId: editing.id, platformRole: editRole });
                toast.success("Role changed");
                setEditing(null);
              }}
            >
              Save
            </AppButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(o) => !o && setToRemove(null)}
        title="Remove from the platform team?"
        description={
          toRemove
            ? `${toRemove.firstName} ${toRemove.lastName} loses access to the platform screens straight away.`
            : ""
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          if (!toRemove) return;
          try {
            await remove.mutateAsync(toRemove.id);
            toast.success("Removed from the platform team");
          } catch (e) {
            // 409: the last platform admin can't be removed (shown by the app-wide toast too).
            if (normalizeApiError(e).status !== 409) throw e;
          }
        }}
      />
    </div>
  );
}
