"use client";

import { useState } from "react";
import { RiAddLine, RiArrowGoForwardLine, RiDeleteBinLine, RiEditLine, RiScales3Line } from "@remixicon/react";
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
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/app/(dashboard)/billing/_components/invoice-dialogs";
import {
  useAddProceeding,
  useProceedingLookups,
  useProceedings,
  useRecordAppeal,
  useRemoveProceeding,
  useUpdateProceeding,
} from "@/hooks/features/use-proceedings";
import { normalizeApiError } from "@/lib/error";
import { formatCalendarDate } from "@/lib/formatter";
import { cn } from "@/lib/utils";
import type {
  LookupItem,
  Proceeding,
  ProceedingKind,
  ProceedingOutcome,
  ProceedingPayload,
  ProceedingRole,
  ProceedingStatus,
} from "@/types/proceeding";

const OTHER_COURT = "__other__";

/** Label for a code from a lookup list, falling back to the code made readable. */
function useLabels() {
  const { data } = useProceedingLookups();
  return (list: string, code: string | null | undefined) => {
    if (!code) return "";
    const hit = data?.[list]?.find((i) => i.code === code);
    return hit?.label ?? code.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
  };
}

/** The case's proceedings in the order they happened; the current one is marked. */
export function CaseProceedings({ caseId, canWrite }: { caseId: string; canWrite: boolean }) {
  const { data, isLoading, isError, error } = useProceedings(caseId);
  const label = useLabels();
  const remove = useRemoveProceeding();
  const [editing, setEditing] = useState<Proceeding | "new" | null>(null);
  const [appealing, setAppealing] = useState<Proceeding | null>(null);
  const [removing, setRemoving] = useState<Proceeding | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const proceedings = data ?? [];
  const byId = new Map(proceedings.map((p) => [p.id, p]));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Where the case is being heard: each court, arbitration or appeal, in order.
        </p>
        {canWrite ? (
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
            <RiAddLine />
            Add a proceeding
          </Button>
        ) : null}
      </div>
      {actionError ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{actionError}</p>
      ) : null}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
      ) : isError ? (
        <p className="py-8 text-center text-sm text-destructive">{normalizeApiError(error).message}</p>
      ) : proceedings.length === 0 ? (
        <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">
          No proceedings yet. Add the court and suit number once the matter is filed.
        </p>
      ) : (
        <ol className="space-y-3">
          {proceedings.map((p) => (
            <li
              key={p.id}
              className={cn(
                "rounded-lg border px-4 py-3 text-sm",
                p.current && "border-primary/40 bg-primary/5",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiScales3Line className="size-4 text-muted-foreground" />
                    <span className="font-medium">{label("proceedingKind", p.kind)}</span>
                    {p.current ? <Badge className="bg-primary text-primary-foreground">Current</Badge> : null}
                    <Badge
                      variant="outline"
                      className={cn(
                        p.status === "ACTIVE" && "border-green-200 bg-green-50 text-green-800",
                        p.status === "STAYED" && "border-amber-200 bg-amber-50 text-amber-800",
                      )}
                    >
                      {label("proceedingStatus", p.status)}
                    </Badge>
                  </div>
                  <p>{p.displayName || p.courtName || "Court not set"}</p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      p.suitNumber ? `Suit ${p.suitNumber}` : null,
                      p.judgeName ? p.judgeName : null,
                      p.clientRole ? `Client is ${label("proceedingRole", p.clientRole).toLowerCase()}` : null,
                      p.filedOn ? `Filed ${formatCalendarDate(p.filedOn)}` : null,
                      p.concludedOn ? `Concluded ${formatCalendarDate(p.concludedOn)}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {p.appealFromId ? (
                    <p className="text-xs text-muted-foreground">
                      Appeal from {byId.get(p.appealFromId)?.displayName ?? "an earlier proceeding"}
                    </p>
                  ) : null}
                  {p.outcome ? (
                    <p className="text-xs">
                      <span className="font-medium">Outcome:</span> {label("proceedingOutcome", p.outcome)}
                      {p.outcomeNotes ? ` — ${p.outcomeNotes}` : ""}
                    </p>
                  ) : null}
                </div>
                {canWrite ? (
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setAppealing(p)}>
                      <RiArrowGoForwardLine />
                      Record an appeal
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label="Edit proceeding" onClick={() => setEditing(p)}>
                      <RiEditLine />
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label="Remove proceeding" onClick={() => setRemoving(p)}>
                      <RiDeleteBinLine />
                    </Button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}

      <ProceedingDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        caseId={caseId}
        proceeding={editing && editing !== "new" ? editing : undefined}
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
      />
      <AppealDialog
        key={appealing?.id ?? "no-appeal"}
        caseId={caseId}
        from={appealing}
        onOpenChange={(o) => !o && setAppealing(null)}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this proceeding?"
        description="For one added by mistake. Its hearings stay on the case, and an appeal from it loses the link back."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        danger
        onConfirm={async () => {
          setActionError(null);
          try {
            await remove.mutateAsync({ caseId, id: removing!.id });
          } catch (err) {
            setActionError(normalizeApiError(err).message);
          }
        }}
      />
    </div>
  );
}

/** Court picker: the firm's list, or type one that isn't there (added to the list on save). */
function CourtField({
  courts,
  court,
  otherCourt,
  onCourt,
  onOtherCourt,
  id,
}: {
  courts: LookupItem[];
  court: string;
  otherCourt: string;
  onCourt: (v: string) => void;
  onOtherCourt: (v: string) => void;
  id: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Court</Label>
      <NativeSelect id={id} className="w-full" value={court} onChange={(e) => onCourt(e.target.value)}>
        <NativeSelectOption value="">Not set</NativeSelectOption>
        {courts.map((c) => (
          <NativeSelectOption key={c.code} value={c.code}>
            {c.label}
          </NativeSelectOption>
        ))}
        <NativeSelectOption value={OTHER_COURT}>Another court…</NativeSelectOption>
      </NativeSelect>
      {court === OTHER_COURT ? (
        <Input
          value={otherCourt}
          onChange={(e) => onOtherCourt(e.target.value)}
          placeholder="Name of the court"
          aria-label="Name of the court"
          maxLength={200}
        />
      ) : null}
    </div>
  );
}

/** "Other court" sends the typed name with addCourt so it joins the firm's list. */
const courtFields = (court: string, otherCourt: string) =>
  court === OTHER_COURT
    ? otherCourt.trim()
      ? { court: otherCourt.trim(), addCourt: true }
      : {}
    : court
      ? { court }
      : {};

function Select<T extends string>({
  id,
  label,
  value,
  onChange,
  items,
  blank,
}: {
  id: string;
  label: string;
  value: T | "";
  onChange: (v: T | "") => void;
  items: LookupItem[];
  blank?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} className="w-full" value={value} onChange={(e) => onChange(e.target.value as T | "")}>
        {blank !== undefined ? <NativeSelectOption value="">{blank}</NativeSelectOption> : null}
        {items.map((i) => (
          <NativeSelectOption key={i.code} value={i.code}>
            {i.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}

function ProceedingDialog({
  caseId,
  proceeding: p,
  open,
  onOpenChange,
}: {
  caseId: string;
  proceeding?: Proceeding;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: lists } = useProceedingLookups(open);
  const add = useAddProceeding();
  const update = useUpdateProceeding();
  const courts = lists?.court ?? [];
  const knownCourt = !p?.court || courts.length === 0 || courts.some((c) => c.code === p.court);
  const [kind, setKind] = useState<ProceedingKind | "">(p?.kind ?? "FIRST_INSTANCE");
  const [court, setCourt] = useState(p?.court ? (knownCourt ? p.court : OTHER_COURT) : "");
  const [otherCourt, setOtherCourt] = useState(knownCourt ? "" : (p?.courtName ?? p?.court ?? ""));
  const [jurisdiction, setJurisdiction] = useState(p?.courtJurisdiction ?? "");
  const [division, setDivision] = useState(p?.division ?? "");
  const [suit, setSuit] = useState(p?.suitNumber ?? "");
  const [judge, setJudge] = useState(p?.judgeName ?? "");
  const [role, setRole] = useState<ProceedingRole | "">(p?.clientRole ?? "");
  const [status, setStatus] = useState<ProceedingStatus | "">(p?.status ?? "ACTIVE");
  const [outcome, setOutcome] = useState<ProceedingOutcome | "">(p?.outcome ?? "");
  const [notes, setNotes] = useState(p?.outcomeNotes ?? "");
  const [filedOn, setFiledOn] = useState(p?.filedOn ?? "");
  const [concludedOn, setConcludedOn] = useState(p?.concludedOn ?? "");
  const [error, setError] = useState<string | null>(null);
  const pending = add.isPending || update.isPending;

  const submit = () => {
    const courtPart = courtFields(court, otherCourt);
    if (!courtPart.court && !suit.trim()) {
      setError("Enter the court or the suit number.");
      return;
    }
    setError(null);
    // PUT replaces every field, so send them all.
    const payload: ProceedingPayload = {
      kind: kind || undefined,
      ...courtPart,
      courtJurisdiction: jurisdiction.trim() || undefined,
      division: division.trim() || undefined,
      suitNumber: suit.trim() || undefined,
      judgeName: judge.trim() || undefined,
      clientRole: role || undefined,
      status: status || undefined,
      outcome: outcome || undefined,
      outcomeNotes: outcome ? notes.trim() || undefined : undefined,
      filedOn: filedOn || undefined,
      concludedOn: concludedOn || undefined,
      appealFromId: p?.appealFromId ?? undefined,
    };
    const opts = {
      onSuccess: () => onOpenChange(false),
      onError: (err: unknown) => setError(normalizeApiError(err).message),
    };
    if (p) update.mutate({ caseId, id: p.id, ...payload }, opts);
    else add.mutate({ caseId, ...payload }, opts);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{p ? "Edit proceeding" : "Add a proceeding"}</DialogTitle>
          <DialogDescription>Needs a court or a suit number. An outcome concludes it.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select id="pr-kind" label="Kind" value={kind} onChange={setKind} items={lists?.proceedingKind ?? []} />
          <Select id="pr-role" label="The client is" value={role} onChange={setRole} items={lists?.proceedingRole ?? []} blank="Not set" />
          <div className="sm:col-span-2">
            <CourtField id="pr-court" courts={courts} court={court} otherCourt={otherCourt} onCourt={setCourt} onOtherCourt={setOtherCourt} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-place">Where it sits</Label>
            <Input id="pr-place" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="e.g. Lagos" maxLength={100} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-division">Division</Label>
            <Input id="pr-division" value={division} onChange={(e) => setDivision(e.target.value)} placeholder="e.g. Ikeja Division" maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-suit">Suit number</Label>
            <Input id="pr-suit" value={suit} onChange={(e) => setSuit(e.target.value)} maxLength={100} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-judge">Judge</Label>
            <Input id="pr-judge" value={judge} onChange={(e) => setJudge(e.target.value)} maxLength={300} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pr-filed">Filed on</Label>
            <Input id="pr-filed" type="date" value={filedOn} onChange={(e) => setFiledOn(e.target.value)} />
          </div>
          <Select id="pr-status" label="Status" value={status} onChange={setStatus} items={lists?.proceedingStatus ?? []} />
          <Select id="pr-outcome" label="Outcome" value={outcome} onChange={setOutcome} items={lists?.proceedingOutcome ?? []} blank="None yet" />
          <div className="space-y-1.5">
            <Label htmlFor="pr-concluded">Concluded on</Label>
            <Input id="pr-concluded" type="date" value={concludedOn} onChange={(e) => setConcludedOn(e.target.value)} />
          </div>
          {outcome ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pr-notes">Outcome notes</Label>
              <Textarea id="pr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
            </div>
          ) : null}
        </div>
        {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <AppButton loading={pending} loadingText="Saving…" onClick={submit}>
            {p ? "Save" : "Add proceeding"}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Every field is optional: the backend picks the usual appeal court and the client's role. */
function AppealDialog({
  caseId,
  from,
  onOpenChange,
}: {
  caseId: string;
  from: Proceeding | null;
  onOpenChange: (open: boolean) => void;
}) {
  const open = !!from;
  const { data: lists } = useProceedingLookups(open);
  const appeal = useRecordAppeal();
  const stillOpen = from?.status !== "CONCLUDED";
  const [priorOutcome, setPriorOutcome] = useState<ProceedingOutcome | "">("");
  const [priorConcluded, setPriorConcluded] = useState("");
  const [court, setCourt] = useState("");
  const [otherCourt, setOtherCourt] = useState("");
  const [suit, setSuit] = useState("");
  const [filedOn, setFiledOn] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    appeal.mutate(
      {
        caseId,
        id: from!.id,
        ...courtFields(court, otherCourt),
        suitNumber: suit.trim() || undefined,
        filedOn: filedOn || undefined,
        priorOutcome: stillOpen ? priorOutcome || undefined : undefined,
        priorConcludedOn: stillOpen ? priorConcluded || undefined : undefined,
      },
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
          <DialogTitle>Record an appeal</DialogTitle>
          <DialogDescription>
            From {from?.displayName ?? "this proceeding"}. Leave the court empty to use where appeals from it usually go.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {stillOpen ? (
            <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
              <p className="text-xs text-muted-foreground sm:col-span-2">How did it end? This concludes it.</p>
              <Select id="ap-prior" label="Outcome" value={priorOutcome} onChange={setPriorOutcome} items={lists?.proceedingOutcome ?? []} blank="Not set" />
              <div className="space-y-1.5">
                <Label htmlFor="ap-prior-date">Concluded on</Label>
                <Input id="ap-prior-date" type="date" value={priorConcluded} onChange={(e) => setPriorConcluded(e.target.value)} />
              </div>
            </div>
          ) : null}
          <CourtField id="ap-court" courts={lists?.court ?? []} court={court} otherCourt={otherCourt} onCourt={setCourt} onOtherCourt={setOtherCourt} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ap-suit">Appeal number</Label>
              <Input id="ap-suit" value={suit} onChange={(e) => setSuit(e.target.value)} maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-filed">Filed on</Label>
              <Input id="ap-filed" type="date" value={filedOn} onChange={(e) => setFiledOn(e.target.value)} />
            </div>
          </div>
        </div>
        {error ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={appeal.isPending}>
            Cancel
          </Button>
          <AppButton loading={appeal.isPending} loadingText="Recording…" onClick={submit}>
            Record appeal
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
