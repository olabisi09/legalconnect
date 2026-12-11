"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RiMailSendLine } from "@remixicon/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import { ClientAccessBadge, clientName } from "@/app/(dashboard)/cases/_components/case-clients";
import {
  useDeactivateClient,
  usePortalClient,
  usePortalClients,
  useResendClientInvite,
  useSetClientRole,
  useSetClientStatus,
} from "@/hooks/features/use-portal-clients";
import { useDebounce } from "@/hooks/use-debounce";
import { usePermission } from "@/hooks/use-permission";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import { CLIENT_ROLES, CLIENT_ROLE_HINT, CLIENT_ROLE_LABEL, ClientRole } from "@/types/client";

const STATUSES = [
  { value: "", label: "Any status" },
  { value: "ACTIVE", label: "Active" },
  { value: "PENDING", label: "Invited" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "DEACTIVATED", label: "Deactivated" },
];

export default function ClientsPage() {
  // Reads the URL's query (open client), so it renders inside Suspense.
  return (
    <Suspense fallback={null}>
      <Clients />
    </Suspense>
  );
}

function Clients() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openId = searchParams.get("client");
  const setOpenId = (id: string | null) => {
    const q = new URLSearchParams(searchParams.toString());
    if (id) q.set("client", id);
    else q.delete("client");
    router.replace(`?${q.toString()}`, { scroll: false });
  };
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const debounced = useDebounce(query.trim(), 300);
  const { data, isLoading } = usePortalClients({
    query: debounced || undefined,
    status: status || undefined,
    page,
    size: 20,
  });
  const clients = data?.data ?? [];

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Practice</p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">Clients</h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Everyone with access to the client portal. Invite clients from a case&apos;s Client portal tab.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder="Search by name or email" aria-label="Search clients" className="w-64" />
        <NativeSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          {STATUSES.map((s) => (
            <NativeSelectOption key={s.value} value={s.value}>{s.label}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : clients.length === 0 ? (
          <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">No clients match.</p>
        ) : (
          <div className="divide-y rounded-lg border">
            {clients.map((c) => (
              <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{clientName(c)}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {c.email} · {CLIENT_ROLE_LABEL[c.role]}
                    {c.cases?.length ? ` · ${c.cases.length} case${c.cases.length === 1 ? "" : "s"}` : ""}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {c.lastLoginAt ? `Signed in ${formatDateTimeString(c.lastLoginAt)}` : "Never signed in"}
                </span>
                <ClientAccessBadge client={c} />
              </button>
            ))}
          </div>
        )}
        {data && (data.pagination.hasPrevious || data.pagination.hasNext) ? (
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="outline" disabled={!data.pagination.hasPrevious} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={!data.pagination.hasNext} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        ) : null}
      </div>

      <ClientDrawer key={openId ?? "none"} id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ClientDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { has } = usePermission();
  const isAdmin = has(P.ORGANIZATION_USER_INVITE);
  const { data: c, isLoading } = usePortalClient(id);
  const setRole = useSetClientRole();
  const setStatus = useSetClientStatus();
  const resend = useResendClientInvite();
  const deactivate = useDeactivateClient();
  const [confirm, setConfirm] = useState<"suspend" | "deactivate" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onError = (err: unknown) => setError(normalizeApiError(err).message);
  const canResend = c?.invitationStatus === "PENDING" || c?.invitationStatus === "EXPIRED";
  const gone = c?.status === "DEACTIVATED";

  return (
    <Drawer open={!!id} onOpenChange={(o) => !o && onClose()} swipeDirection="right">
      <DrawerContent className="ml-auto h-full w-full max-w-lg rounded-none border-l border-border">
        {isLoading || !c ? (
          <div className="p-6 text-sm text-muted-foreground">Loading…</div>
        ) : (
          <>
            <DrawerHeader className="border-b border-border text-left">
              <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">§ Portal client</p>
              <DrawerTitle className="font-newsreader text-xl font-medium">{clientName(c)}</DrawerTitle>
              <DrawerDescription className="flex items-center gap-2 pt-1">
                {c.email}
                <ClientAccessBadge client={c} />
              </DrawerDescription>
            </DrawerHeader>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
              {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-destructive">{error}</p> : null}

              <dl className="space-y-1.5">
                {c.phone ? <div className="flex justify-between"><dt className="text-muted-foreground">Phone</dt><dd>{c.phone}</dd></div> : null}
                <div className="flex justify-between"><dt className="text-muted-foreground">Last signed in</dt><dd>{c.lastLoginAt ? formatDateTimeString(c.lastLoginAt) : "Never"}</dd></div>
                {c.invitedAt ? <div className="flex justify-between"><dt className="text-muted-foreground">Invited</dt><dd>{formatDateTimeString(c.invitedAt)}</dd></div> : null}
                {c.invitationExpiresAt && canResend ? (
                  <div className="flex justify-between"><dt className="text-muted-foreground">Link {c.invitationStatus === "EXPIRED" ? "expired" : "valid until"}</dt><dd>{formatDateTimeString(c.invitationExpiresAt)}</dd></div>
                ) : null}
              </dl>

              <div>
                <p className="mb-1.5 font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">Cases</p>
                {c.cases?.length ? (
                  <ul className="space-y-1">
                    {c.cases.map((k) => (
                      <li key={k.id}>
                        <Link href={`/cases/${k.id}?tab=clients`} className="hover:underline">
                          {k.caseNumber} · {k.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">No cases you can see.</p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="font-plexmono text-[10px] uppercase tracking-wide text-muted-foreground">What they can do</p>
                {isAdmin && !gone ? (
                  <NativeSelect
                    aria-label="Role"
                    className="w-full"
                    value={c.role}
                    disabled={setRole.isPending}
                    onChange={(e) => {
                      setError(null);
                      setRole.mutate({ id: c.id, role: e.target.value as ClientRole }, { onError });
                    }}
                  >
                    {CLIENT_ROLES.map((r) => (
                      <NativeSelectOption key={r} value={r}>{CLIENT_ROLE_LABEL[r]}</NativeSelectOption>
                    ))}
                  </NativeSelect>
                ) : (
                  <p>{CLIENT_ROLE_LABEL[c.role]}</p>
                )}
                <p className="text-xs text-muted-foreground">{CLIENT_ROLE_HINT[c.role]}</p>
              </div>

              {isAdmin && !gone ? (
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  {canResend ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resend.isPending}
                      onClick={() => {
                        setError(null);
                        resend.mutate(c.id, {
                          onSuccess: (r) =>
                            r.emailSent
                              ? toast.success(`New invitation sent to ${c.email}`)
                              : setError("The invitation was renewed, but the email couldn't be sent. Try again later."),
                          onError,
                        });
                      }}
                    >
                      <RiMailSendLine />
                      Resend invitation
                    </Button>
                  ) : null}
                  {c.status === "SUSPENDED" ? (
                    <Button size="sm" variant="outline" disabled={setStatus.isPending} onClick={() => { setError(null); setStatus.mutate({ id: c.id, status: "ACTIVE" }, { onError }); }}>
                      Restore access
                    </Button>
                  ) : c.status === "ACTIVE" ? (
                    <Button size="sm" variant="outline" onClick={() => setConfirm("suspend")}>Suspend</Button>
                  ) : null}
                  <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirm("deactivate")}>
                    Deactivate
                  </Button>
                </div>
              ) : null}
            </div>

            <ConfirmDialog
              open={confirm === "suspend"}
              onOpenChange={(o) => !o && setConfirm(null)}
              title="Suspend portal access?"
              description="They're signed out and can't sign in until you restore access. Their cases and messages stay."
              confirmLabel="Suspend"
              pendingLabel="Suspending…"
              isPending={setStatus.isPending}
              danger
              onConfirm={async () => {
                try {
                  await setStatus.mutateAsync({ id: c.id, status: "SUSPENDED" });
                } catch (err) {
                  onError(err);
                }
              }}
            />
            <ConfirmDialog
              open={confirm === "deactivate"}
              onOpenChange={(o) => !o && setConfirm(null)}
              title="Deactivate this client?"
              description="They're signed out and lose portal access to every case. Their messages and uploads stay on the cases."
              confirmLabel="Deactivate"
              pendingLabel="Deactivating…"
              isPending={deactivate.isPending}
              danger
              onConfirm={async () => {
                try {
                  await deactivate.mutateAsync(c.id);
                } catch (err) {
                  onError(err);
                }
              }}
            />
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
