"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiAddLine, RiCloseLine, RiSearchLine } from "@remixicon/react";
import { AppButton } from "@/components/app-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useConflictCheck, useConflictChecks, useRunConflictCheck } from "@/hooks/features/use-conflicts";
import { useDebounce } from "@/hooks/use-debounce";
import { normalizeApiError } from "@/lib/error";
import { formatDateTimeString } from "@/lib/formatter";
import { CreateCase } from "@/app/(dashboard)/cases/_components/create-case";
import type { ConflictCheck, ConflictParty, ConflictStatus } from "@/types/conflict";
import { ConflictResult, ConflictStatusBadge, STATUS_TEXT } from "./_components/conflict-result";

export default function ConflictsPage() {
  // Reads the URL's query (open check), so it renders inside Suspense.
  return (
    <Suspense fallback={null}>
      <Conflicts />
    </Suspense>
  );
}

function Conflicts() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openId = searchParams.get("check");
  const setOpenId = (id: string | null) => {
    const q = new URLSearchParams(searchParams.toString());
    if (id) q.set("check", id);
    else q.delete("check");
    router.replace(`?${q.toString()}`, { scroll: false });
  };
  const [latest, setLatest] = useState<ConflictCheck | null>(null);
  // Re-read after an override, so the panel shows the new status.
  const { data: latestFresh } = useConflictCheck(latest?.id ?? null);
  const shown = latestFresh ?? latest;
  const [newCaseFor, setNewCaseFor] = useState<string | null>(null);

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Practice</p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">Conflict checks</h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Before taking on a matter, check the client and the other side against every party on the firm&apos;s cases, open or closed.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border p-5">
          <h2 className="mb-3 font-medium">Run a check</h2>
          <CheckForm onDone={setLatest} />
        </section>
        <section className="rounded-lg border p-5">
          <h2 className="mb-3 font-medium">Result</h2>
          {shown ? (
            <ConflictResult check={shown} onOpenCase={() => setNewCaseFor(shown.id)} />
          ) : (
            <p className="text-sm text-muted-foreground">Run a check to see any matches here.</p>
          )}
        </section>
      </div>

      <History onOpen={setOpenId} />

      <CheckDrawer id={openId} onClose={() => setOpenId(null)} onOpenCase={setNewCaseFor} />
      <CreateCase
        key={newCaseFor ?? "no-case"}
        open={!!newCaseFor}
        onOpenChange={(o) => !o && setNewCaseFor(null)}
        defaultConflictCheckId={newCaseFor ?? undefined}
        onCreated={(caseId) => router.push(`/cases/${caseId}`)}
      />
    </div>
  );
}

function CheckForm({ onDone }: { onDone: (check: ConflictCheck) => void }) {
  const run = useRunConflictCheck();
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [parties, setParties] = useState<ConflictParty[]>([{ name: "" }]);
  const [error, setError] = useState<string | null>(null);

  const opposing = parties.filter((p) => p.name.trim());
  const empty = !clientName.trim() && !clientEmail.trim() && !clientPhone.trim() && !caseTitle.trim() && !opposing.length;

  const submit = () => {
    if (empty) {
      setError("Enter at least the client or one opposing party.");
      return;
    }
    setError(null);
    run.mutate(
      {
        clientName: clientName.trim() || undefined,
        clientEmail: clientEmail.trim() || undefined,
        clientPhone: clientPhone.trim() || undefined,
        caseTitle: caseTitle.trim() || undefined,
        opposingParties: opposing.map((p) => ({ name: p.name.trim(), entityType: p.entityType })),
      },
      { onSuccess: onDone, onError: (err) => setError(normalizeApiError(err).message) },
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cc-client">Client</Label>
        <Input id="cc-client" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Person or company" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cc-email">Client email</Label>
          <Input id="cc-email" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cc-phone">Client phone</Label>
          <Input id="cc-phone" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Opposing parties</Label>
        {parties.map((p, i) => (
          <div key={i} className="flex gap-2">
            <Input
              value={p.name}
              onChange={(e) => setParties((list) => list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              placeholder="Name"
              aria-label={`Opposing party ${i + 1}`}
            />
            <NativeSelect
              aria-label={`Opposing party ${i + 1} type`}
              value={p.entityType ?? ""}
              onChange={(e) =>
                setParties((list) =>
                  list.map((x, j) =>
                    j === i ? { ...x, entityType: (e.target.value || undefined) as ConflictParty["entityType"] } : x,
                  ),
                )
              }
            >
              <NativeSelectOption value="">Either</NativeSelectOption>
              <NativeSelectOption value="INDIVIDUAL">Person</NativeSelectOption>
              <NativeSelectOption value="ORGANIZATION">Organisation</NativeSelectOption>
            </NativeSelect>
            {parties.length > 1 ? (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove opposing party ${i + 1}`}
                onClick={() => setParties((list) => list.filter((_, j) => j !== i))}
              >
                <RiCloseLine />
              </Button>
            ) : null}
          </div>
        ))}
        <Button size="sm" variant="ghost" onClick={() => setParties((l) => [...l, { name: "" }])}>
          <RiAddLine />
          Add another
        </Button>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cc-title">Case title (optional)</Label>
        <Input id="cc-title" value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} placeholder="e.g. Bello v Federal Mortgage Bank" />
      </div>
      {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      <AppButton loading={run.isPending} loadingText="Checking…" onClick={submit} disabled={empty}>
        <RiSearchLine />
        Check for conflicts
      </AppButton>
    </div>
  );
}

function History({ onOpen }: { onOpen: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ConflictStatus | "">("");
  const [page, setPage] = useState(0);
  const debounced = useDebounce(search.trim(), 300);
  const { data, isLoading } = useConflictChecks({
    search: debounced || undefined,
    status: status || undefined,
    page,
    size: 20,
  });
  const checks = data?.data ?? [];

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">History</h2>
        <div className="flex gap-2">
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search names" aria-label="Search checks" className="w-56" />
          <NativeSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value as ConflictStatus | ""); setPage(0); }}>
            <NativeSelectOption value="">Any result</NativeSelectOption>
            {(Object.keys(STATUS_TEXT) as ConflictStatus[]).map((s) => (
              <NativeSelectOption key={s} value={s}>{STATUS_TEXT[s]}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : checks.length === 0 ? (
        <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">No checks yet.</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {checks.map((c) => (
            <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/40">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.clientName || c.caseTitle || "Unnamed check"}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {c.opposingParties?.length ? `Against ${c.opposingParties.map((p) => p.name).join(", ")} · ` : ""}
                  {c.createdBy?.name ?? "Someone"} · {formatDateTimeString(c.createdAt)}
                </p>
              </div>
              {c.counts && (c.counts.direct || c.counts.potential) ? (
                <span className="text-xs text-muted-foreground">
                  {c.counts.direct} direct · {c.counts.potential} to check
                </span>
              ) : null}
              <ConflictStatusBadge status={c.status} />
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
    </section>
  );
}

function CheckDrawer({
  id,
  onClose,
  onOpenCase,
}: {
  id: string | null;
  onClose: () => void;
  onOpenCase: (checkId: string) => void;
}) {
  const { data, isLoading, isError, error } = useConflictCheck(id);
  return (
    <Drawer open={!!id} onOpenChange={(o) => !o && onClose()} swipeDirection="right">
      <DrawerContent className="ml-auto h-full w-full max-w-lg rounded-none border-l border-border">
        <DrawerHeader className="border-b border-border text-left">
          <p className="font-plexmono text-[10.5px] uppercase tracking-wide text-primary">§ Conflict check</p>
          <DrawerTitle className="font-newsreader text-xl font-medium">
            {data?.clientName || data?.caseTitle || "Conflict check"}
          </DrawerTitle>
          <DrawerDescription>Matches against every party on the firm&apos;s cases.</DrawerDescription>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : isError ? (
            <p className="text-sm text-destructive">{normalizeApiError(error).message}</p>
          ) : data ? (
            <ConflictResult check={data} onOpenCase={() => onOpenCase(data.id)} />
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
