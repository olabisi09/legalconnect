"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHashTab } from "@/hooks/use-hash-tab";
import { usePermission } from "@/hooks/use-permission";
import { P } from "@/lib/permissions";
import { isPlatformStaff } from "@/lib/platform";
import { useAuthStore } from "@/store/auth-store";
import { TeamSection } from "../organizations/_components/team";
import { AccountTab } from "./_components/account-tab";
import { ApiKeysTab } from "./_components/api-keys-tab";
import { FirmTab } from "./_components/firm-tab";
import { NotificationsTab } from "./_components/notifications-tab";
import { SecurityTab } from "./_components/security-tab";

const TABS = ["account", "security", "notifications", "team", "firm", "api-keys"] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const { has } = usePermission();
  const [tab, setTab] = useHashTab(TABS, "account");

  if (!isHydrated || !user) return null;

  // Account, security and notifications are for everyone; the rest follow the backend's rules for each endpoint.
  const inFirm = Boolean(user.orgId) && !isPlatformStaff(user);
  const canManageTeam = inFirm && has(P.ORGANIZATION_USER_INVITE);
  const canSeePlan = inFirm && ["SUPER_ADMIN", "ADMIN", "FINANCE"].includes(user.role);
  const canManageKeys = inFirm && has(P.INTEGRATION_API_KEY_MANAGE);
  const shown: Record<Tab, boolean> = {
    account: true,
    security: true,
    notifications: true,
    team: canManageTeam,
    firm: canManageTeam || canSeePlan,
    "api-keys": canManageKeys,
  };
  const current: Tab = shown[tab] ? tab : "account";

  return (
    <div>
      <p className="font-plexmono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        {user.orgName || "LegalConnect"}
      </p>
      <h1 className="mt-2 font-newsreader text-[28px] font-medium text-foreground">Settings</h1>
      <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
        Your profile and sign-in{canManageTeam ? ", and how your firm is set up" : ""}.
      </p>

      <Tabs value={current} onValueChange={(v) => setTab(v as Tab)} className="mt-6">
        <TabsList variant="line">
          <TabsTrigger value="account">My account</TabsTrigger>
          <TabsTrigger value="security">Sign-in and security</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          {shown.team ? <TabsTrigger value="team">Team</TabsTrigger> : null}
          {shown.firm ? <TabsTrigger value="firm">Firm</TabsTrigger> : null}
          {shown["api-keys"] ? <TabsTrigger value="api-keys">API keys</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="account">
          <AccountTab />
        </TabsContent>
        <TabsContent value="security">
          <SecurityTab />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationsTab />
        </TabsContent>
        {shown.team ? (
          <TabsContent value="team" className="pt-6">
            <TeamSection />
          </TabsContent>
        ) : null}
        {shown.firm ? (
          <TabsContent value="firm">
            <FirmTab showDetails={canManageTeam} showPlan={canSeePlan} />
          </TabsContent>
        ) : null}
        {shown["api-keys"] ? (
          <TabsContent value="api-keys">
            <ApiKeysTab />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
