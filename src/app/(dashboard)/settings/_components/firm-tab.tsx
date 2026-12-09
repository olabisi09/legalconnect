"use client";

import Link from "next/link";
import { RiArrowRightLine } from "@remixicon/react";
import { useOrgProfile } from "@/hooks/features/use-orgs";
import { useSubscription } from "@/hooks/features/use-settings";
import { usePermission } from "@/hooks/use-permission";
import { formatMoney } from "@/lib/formatter";
import { P } from "@/lib/permissions";
import { canViewPayments } from "@/lib/platform";
import { useAuthStore } from "@/store/auth-store";
import { Notice, SettingsSection } from "./settings-ui";

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 text-[13px] last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "—"}</span>
    </div>
  );
}

function Plan({ orgId }: { orgId: string }) {
  const { data: sub, isLoading } = useSubscription(orgId);
  if (isLoading || !sub) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const share = sub.maxUsers > 0 ? Math.min(sub.seatsUsed / sub.maxUsers, 1) : 0;
  const full = sub.maxUsers > 0 && sub.seatsUsed >= sub.maxUsers;
  const near = share >= 0.9;

  return (
    <div className="max-w-lg space-y-4">
      <div>
        <Row label="Plan" value={sub.tier.replaceAll("_", " ").toLowerCase()} />
        <Row label="Status" value={sub.status.replaceAll("_", " ").toLowerCase()} />
        {sub.monthlyPrice != null ? (
          <Row label="Price" value={`${formatMoney(sub.monthlyPrice, "NGN")} a month`} />
        ) : null}
        {sub.renewsAt ? <Row label="Renews" value={sub.renewsAt} /> : null}
      </div>
      <div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Seats used (staff and pending invitations)</span>
          <span>
            {sub.seatsUsed} of {sub.maxUsers}
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-lc-ink/10">
          <div
            className={`h-full rounded-full ${near ? "bg-lc-stamp" : "bg-lc-ledger"}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
      </div>
      {full ? (
        <Notice tone="warn">
          Every seat is taken, so new invitations will be refused. Contact LegalConnect to add seats.
        </Notice>
      ) : null}
    </div>
  );
}

function FirmDetails({ orgId }: { orgId: string }) {
  const { data: org } = useOrgProfile(orgId);
  if (!org) return <p className="text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="max-w-lg">
      <Row label="Name" value={org.name} />
      <Row label="Type" value={org.type?.replaceAll("_", " ").toLowerCase()} />
      <Row label="Jurisdiction" value={org.jurisdiction} />
      <Row label="Main email" value={org.primaryEmail} />
      <Row label="Main phone" value={org.primaryPhone} />
      <Row label="Billing email" value={org.billingEmail} />
      <p className="mt-3 text-xs text-muted-foreground">
        Editing the firm&apos;s details and logo is coming next.
      </p>
    </div>
  );
}

function LinkCard({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <Link
      href={href}
      className="group flex items-start justify-between gap-3 rounded-[3px] border border-border px-4 py-3 hover:border-primary/40"
    >
      <span>
        <span className="block text-[13px] font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      <RiArrowRightLine className="mt-0.5 size-4 text-muted-foreground group-hover:text-primary" />
    </Link>
  );
}

export function FirmTab({ showPlan, showDetails }: { showPlan: boolean; showDetails: boolean }) {
  const user = useAuthStore((s) => s.user);
  const { has } = usePermission();
  const orgId = user?.orgId;
  if (!orgId) return null;

  const links = [
    has(P.BILLING_READ)
      ? { href: "/billing#settings", title: "Billing settings", text: "Invoice numbering, tax, rates and reminders" }
      : null,
    has(P.TRUST_READ)
      ? { href: "/trust", title: "Trust accounting", text: "Client accounts and their settings" }
      : null,
    canViewPayments(user)
      ? { href: "/settings/payments", title: "Payments setup", text: "Take invoice and client-account payments online" }
      : null,
  ].filter(Boolean) as { href: string; title: string; text: string }[];

  return (
    <div>
      {showDetails ? (
        <SettingsSection title="Firm details" description="As clients see them on invoices and emails.">
          <FirmDetails orgId={orgId} />
        </SettingsSection>
      ) : null}
      {showPlan ? (
        <SettingsSection title="Plan and seats" description="Set by LegalConnect. Contact us to change your plan.">
          <Plan orgId={orgId} />
        </SettingsSection>
      ) : null}
      {links.length ? (
        <SettingsSection title="Other firm settings">
          <div className="grid max-w-lg gap-2">
            {links.map((l) => (
              <LinkCard key={l.href} {...l} />
            ))}
          </div>
        </SettingsSection>
      ) : null}
    </div>
  );
}
