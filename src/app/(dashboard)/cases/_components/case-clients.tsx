"use client";

import { useState } from "react";
import { RiMailSendLine, RiUserAddLine, RiUserLine } from "@remixicon/react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useAddClientToCase,
  useInviteClientToCase,
  usePortalClients,
  useRemoveClientFromCase,
  useResendClientInvite,
} from "@/hooks/features/use-portal-clients";
import { usePermission } from "@/hooks/use-permission";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import {
  CLIENT_ROLES,
  CLIENT_ROLE_HINT,
  CLIENT_ROLE_LABEL,
  ClientRole,
  PortalClient,
} from "@/types/client";
import type { CaseDetail } from "@/types/case";
import { partyDisplayName } from "../case-utils";

export const clientName = (c: Pick<PortalClient, "firstName" | "lastName" | "email">) =>
  [c.firstName, c.lastName].filter(Boolean).join(" ") || c.email;

/** Where the client is with the portal: invited, link expired, active, suspended… */
export function ClientAccessBadge({ client }: { client: PortalClient }) {
  const inv = client.invitationStatus;
  if (inv === "PENDING")
    return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Invited</Badge>;
  if (inv === "EXPIRED")
    return <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Invite expired</Badge>;
  if (client.status === "SUSPENDED")
    return <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Suspended</Badge>;
  if (client.status === "DEACTIVATED")
    return <Badge variant="outline" className="text-muted-foreground">Deactivated</Badge>;
  if (client.status === "ACTIVE")
    return <Badge variant="outline" className="border-green-200 bg-green-50 text-green-800">Active</Badge>;
  return <Badge variant="outline">{client.status}</Badge>;
}

/** Who on the client's side can use the portal for this case. */
export function CaseClients({
  caseDetail,
  canWrite,
}: {
  caseDetail: CaseDetail;
  /** Inviting, adding and removing need write access on the case. */
  canWrite: boolean;
}) {
  const { has } = usePermission();
  const isAdmin = has(P.ORGANIZATION_USER_INVITE);
  const { data, isLoading } = usePortalClients({ caseId: caseDetail.id, size: 100 });
  const remove = useRemoveClientFromCase();
  const resend = useResendClientInvite();
  const [dialog, setDialog] = useState<"invite" | "existing" | null>(null);
  const [removing, setRemoving] = useState<PortalClient | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clients = data?.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Clients who can follow this case in the portal: messages, documents, invoices and hearings.
        </p>
        {canWrite ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setDialog("existing")}>
              Add an existing client
            </Button>
            <Button size="sm" onClick={() => setDialog("invite")}>
              <RiUserAddLine />
              Invite a client
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      ) : null}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
      ) : clients.length === 0 ? (
        <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">
          Nobody on the client&apos;s side has portal access to this case yet.
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {clients.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                <RiUserLine className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{clientName(c)}</p>
                <p className="text-xs text-muted-foreground">
                  {c.email} · {CLIENT_ROLE_LABEL[c.role]}
                  {c.invitationStatus === "PENDING" && c.invitationExpiresAt
                    ? ` · link valid until ${formatDateTimeString(c.invitationExpiresAt)}`
                    : c.lastLoginAt
                      ? ` · last signed in ${formatDateTimeString(c.lastLoginAt)}`
                      : ""}
                </p>
              </div>
              <ClientAccessBadge client={c} />
              {isAdmin && (c.invitationStatus === "PENDING" || c.invitationStatus === "EXPIRED") ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={resend.isPending}
                  onClick={() => {
                    setError(null);
                    resend.mutate(c.id, {
                      onSuccess: (r) =>
                        r.emailSent
                          ? toast.success(`New invitation sent to ${c.email}`)
                          : setError(
                              "The invitation was renewed, but the email couldn't be sent. Try again, or give them the portal address another way.",
                            ),
                      onError: (err) => setError(normalizeApiError(err).message),
                    });
                  }}
                >
                  <RiMailSendLine />
                  Resend
                </Button>
              ) : null}
              {canWrite ? (
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setRemoving(c)}>
                  Remove
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <InviteClientDialog
        key={dialog === "invite" ? "invite-open" : "invite-closed"}
        caseDetail={caseDetail}
        open={dialog === "invite"}
        onOpenChange={(o) => setDialog(o ? "invite" : null)}
      />
      <AddExistingClientDialog
        key={dialog === "existing" ? "existing-open" : "existing-closed"}
        caseId={caseDetail.id}
        onCase={new Set(clients.map((c) => c.id))}
        open={dialog === "existing"}
        onOpenChange={(o) => setDialog(o ? "existing" : null)}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove their access to this case?"
        description={`${removing ? clientName(removing) : ""} won't see this case in the portal any more. Their other cases aren't affected, and you can give access again later.`}
        confirmLabel="Remove access"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync({ caseId: caseDetail.id, clientUserId: removing!.id });
          } catch (err) {
            setError(normalizeApiError(err).message);
          }
        }}
      />
    </div>
  );
}

function InviteClientDialog({
  caseDetail,
  open,
  onOpenChange,
}: {
  caseDetail: CaseDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const invite = useInviteClientToCase();
  const add = useAddClientToCase();
  // Parties with an email are the likely invitees; the primary client first.
  const parties = (caseDetail.parties ?? [])
    .filter((p) => p.partyType === "CLIENT" || p.partyType === "RELATED_ENTITY" || p.primaryClient)
    .sort((a, b) => Number(b.primaryClient) - Number(a.primaryClient));
  const [partyId, setPartyId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ClientRole>("PRIMARY_CONTACT");
  const [error, setError] = useState<string | null>(null);
  // Already the firm's client: offer to give them access instead.
  const [existingId, setExistingId] = useState<string | null>(null);

  const pickParty = (id: string) => {
    setPartyId(id);
    const p = parties.find((x) => x.id === id);
    if (!p) return;
    if (p.firstName || p.lastName) {
      setFirstName(p.firstName ?? "");
      setLastName(p.lastName ?? "");
    }
    setEmail(p.email ?? "");
  };

  const submit = () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError("Enter their first name, last name and email.");
      return;
    }
    setError(null);
    setExistingId(null);
    invite.mutate(
      {
        caseId: caseDetail.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        role,
        partyId: partyId || undefined,
      },
      {
        onSuccess: (c) => {
          if (c.invitationEmailSent === false) {
            toast.warning(
              `${clientName(c)} was invited, but the email couldn't be sent. An admin can resend it.`,
            );
          } else {
            toast.success(`Invitation sent to ${c.email}`);
          }
          onOpenChange(false);
        },
        onError: (err) => {
          const e = normalizeApiError(err);
          if (e.errorCode === "CLIENT_ALREADY_EXISTS") {
            const id = (e.data as { clientUserId?: string } | undefined)?.clientUserId ?? null;
            setExistingId(id);
            setError(
              id
                ? "This email is already one of the firm's portal clients."
                : "This email is already one of the firm's portal clients. Use “Add an existing client”.",
            );
          } else if (e.errorCode === "CLIENT_EMAIL_IS_STAFF") {
            setError("This email belongs to someone on the firm's staff. Clients need their own email.");
          } else if (e.errorCode === "INVALID_PARTY") {
            setError("That party isn't on this case any more. Choose another, or none.");
          } else {
            setError(e.message);
          }
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite a client to the portal</DialogTitle>
          <DialogDescription>
            They get an email from the firm to set a password, then see this case.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {parties.length ? (
            <div className="space-y-1.5">
              <Label htmlFor="invite-party">Who on the case (optional)</Label>
              <NativeSelect id="invite-party" className="w-full" value={partyId} onChange={(e) => pickParty(e.target.value)}>
                <NativeSelectOption value="">Not linked to a party</NativeSelectOption>
                {parties.map((p) => (
                  <NativeSelectOption key={p.id} value={p.id}>
                    {partyDisplayName(p)}
                    {p.primaryClient ? " (primary client)" : ""}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <p className="text-xs text-muted-foreground">Fills in their details and links them to that party.</p>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="invite-first">First name</Label>
              <Input id="invite-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-last">Last name</Label>
              <Input id="invite-last" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-role">What they can do</Label>
            <NativeSelect id="invite-role" className="w-full" value={role} onChange={(e) => setRole(e.target.value as ClientRole)}>
              {CLIENT_ROLES.map((r) => (
                <NativeSelectOption key={r} value={r}>
                  {CLIENT_ROLE_LABEL[r]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{CLIENT_ROLE_HINT[role]}</p>
          </div>
          {error ? (
            <div className="space-y-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <p>{error}</p>
              {existingId ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={add.isPending}
                  onClick={() =>
                    add.mutate(
                      { caseId: caseDetail.id, clientUserId: existingId },
                      {
                        onSuccess: () => {
                          toast.success("They can now see this case in the portal");
                          onOpenChange(false);
                        },
                        onError: (err) => {
                          const e = normalizeApiError(err);
                          setExistingId(null);
                          setError(
                            e.errorCode === "CLIENT_ALREADY_ON_CASE"
                              ? "They already have access to this case."
                              : e.message,
                          );
                        },
                      },
                    )
                  }
                >
                  Give them access to this case
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={invite.isPending}>
            Cancel
          </Button>
          <AppButton loading={invite.isPending} loadingText="Inviting…" onClick={submit}>
            Send invitation
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddExistingClientDialog({
  caseId,
  onCase,
  open,
  onOpenChange,
}: {
  caseId: string;
  onCase: Set<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const { data, isLoading } = usePortalClients({ query: query.trim() || undefined, size: 50 }, open);
  const add = useAddClientToCase();
  const [error, setError] = useState<string | null>(null);
  const clients = (data?.data ?? []).filter((c) => !onCase.has(c.id) && c.status !== "DEACTIVATED");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add an existing client</DialogTitle>
          <DialogDescription>Give one of the firm&apos;s portal clients access to this case. They aren&apos;t emailed.</DialogDescription>
        </DialogHeader>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or email" aria-label="Search clients" autoFocus />
        <div className="max-h-72 overflow-y-auto rounded-md border">
          {isLoading ? (
            <p className="p-3 text-sm text-muted-foreground">Loading…</p>
          ) : clients.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">No other clients match.</p>
          ) : (
            clients.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={add.isPending}
                onClick={() => {
                  setError(null);
                  add.mutate(
                    { caseId, clientUserId: c.id },
                    {
                      onSuccess: () => {
                        toast.success(`${clientName(c)} can now see this case`);
                        onOpenChange(false);
                      },
                      onError: (err) => {
                        const e = normalizeApiError(err);
                        setError(e.errorCode === "CLIENT_ALREADY_ON_CASE" ? "They already have access to this case." : e.message);
                      },
                    },
                  );
                }}
                className="flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted disabled:opacity-50"
              >
                <span>
                  <span className="font-medium">{clientName(c)}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{c.email}</span>
                </span>
                <ClientAccessBadge client={c} />
              </button>
            ))
          )}
        </div>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
