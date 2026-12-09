"use client";

/** Layout pieces shared by the Settings tabs. */

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6 border-b border-border py-6 last:border-b-0 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-newsreader text-lg font-medium">{title}</h2>
        {description ? (
          <div className="mt-1 text-[13px] text-muted-foreground">{description}</div>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "bad" | "good";
  children: React.ReactNode;
}) {
  const styles = {
    info: "border-border bg-secondary text-foreground",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    bad: "border-lc-stamp/30 bg-lc-stamp/5 text-foreground",
    good: "border-lc-ledger/30 bg-lc-ledger-pale/50 text-foreground",
  }[tone];
  return <div className={`rounded-[3px] border px-4 py-3 text-[13px] ${styles}`}>{children}</div>;
}

export function formatWhen(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
