"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSetUserRate, useUserRates } from "@/hooks/features/use-billing";
import { useTeamMembers } from "@/hooks/features/use-team";
import { useTimeByUser } from "@/hooks/features/use-time";
import { usePermission } from "@/hooks/use-permission";
import { formatDateTimeString, formatMoney } from "@/lib/formatter";
import { P } from "@/lib/permissions";

type Person = { userId: string; name: string; rate: number | null; updatedAt: string | null };

/**
 * Everyone a rate could matter for. The rate list only holds people who already have a
 * rate, and the staff list is admin-only, so also include people who've logged time.
 */
function usePeople(): { people: Person[]; isLoading: boolean } {
  const { has } = usePermission();
  const { data: rates, isLoading: ratesLoading } = useUserRates();
  const { data: staff } = useTeamMembers(undefined, has(P.ORGANIZATION_USER_INVITE));
  const { data: loggers } = useTimeByUser({});
  const byId = new Map<string, Person>();
  for (const m of staff ?? []) {
    if (m.status && m.status !== "ACTIVE") continue;
    byId.set(m.id, {
      userId: m.id,
      name: `${m.firstName ?? ""} ${m.lastName ?? ""}`.trim() || m.email,
      rate: null,
      updatedAt: null,
    });
  }
  for (const l of loggers ?? []) {
    if (!byId.has(l.userId))
      byId.set(l.userId, { userId: l.userId, name: l.userName ?? "—", rate: null, updatedAt: null });
  }
  for (const r of rates ?? []) {
    const p = byId.get(r.userId);
    byId.set(r.userId, {
      userId: r.userId,
      name: r.userName ?? p?.name ?? "—",
      rate: r.hourlyRate,
      updatedAt: r.updatedAt,
    });
  }
  const people = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { people, isLoading: ratesLoading };
}

function RateRow({ person, currency }: { person: Person; currency: string | null }) {
  const [value, setValue] = useState(person.rate != null ? String(person.rate) : "");
  const save = useSetUserRate();
  const changed = value !== (person.rate != null ? String(person.rate) : "");

  const submit = async (rate: number | null) => {
    if (rate !== null && !(rate > 0)) {
      toast.error("The rate must be above zero.");
      return;
    }
    await save.mutateAsync({ userId: person.userId, hourlyRate: rate });
    toast.success(rate === null ? `${person.name} uses the firm's rate` : `Rate saved for ${person.name}`);
  };

  return (
    <li className="grid grid-cols-[1fr_9rem_auto] items-center gap-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-[13px]">{person.name}</p>
        <p className="font-plexmono text-[11px] text-muted-foreground">
          {person.rate != null
            ? `${formatMoney(person.rate, currency)}/h${person.updatedAt ? ` · set ${formatDateTimeString(person.updatedAt)}` : ""}`
            : "Uses the firm's rate"}
        </p>
      </div>
      <Input
        type="number"
        min={0}
        step="0.01"
        aria-label={`Hourly rate for ${person.name}`}
        placeholder="Firm rate"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="flex gap-1.5">
        <Button
          size="xs"
          variant="outline"
          disabled={!changed || save.isPending || value.trim() === ""}
          onClick={() => submit(Number(value))}
        >
          Save
        </Button>
        {person.rate != null ? (
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground"
            disabled={save.isPending}
            onClick={() => {
              setValue("");
              submit(null);
            }}
          >
            Clear
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/** Per-person hourly rates, shown once the firm turns them on. Needs BILLING:WRITE. */
export function UserRates({ currency }: { currency: string | null }) {
  const { people, isLoading } = usePeople();
  return (
    <section className="grid gap-6 border-t border-border py-6 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-newsreader text-lg font-medium">Rates per person</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Used for time with no rate of its own or on its case. New time copies
          the rate that applies when it&apos;s logged; time already logged keeps
          its rate.
        </p>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !people.length ? (
        <p className="text-sm text-muted-foreground">No one to set a rate for yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {people.map((p) => (
            <RateRow key={`${p.userId}-${p.rate ?? "none"}`} person={p} currency={currency} />
          ))}
        </ul>
      )}
    </section>
  );
}
