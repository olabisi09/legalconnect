"use client";

import { Switch } from "@/components/ui/switch";
import {
  useNotificationPreferences,
  useNotificationTypes,
  useUpdateNotificationPreferences,
} from "@/hooks/features/use-notifications";
import { NotificationTypeInfo } from "@/types/notification";
import { Notice, SettingsSection } from "./settings-ui";

type Channel = "email" | "inApp";

const MASTER: {
  channel: Channel;
  field: "emailNotifications" | "inAppNotifications";
  title: string;
  short: string;
  hint: string;
}[] = [
  { channel: "email", field: "emailNotifications", title: "Email", short: "Email", hint: "Sent to your sign-in email address." },
  { channel: "inApp", field: "inAppNotifications", title: "In the app", short: "In app", hint: "The bell at the top of each page." },
];

function groupTypes(types: NotificationTypeInfo[]) {
  const groups = new Map<string, NotificationTypeInfo[]>();
  for (const t of types) groups.set(t.group, [...(groups.get(t.group) ?? []), t]);
  return [...groups.entries()];
}

export function NotificationsTab() {
  const { data: types, isLoading: typesLoading } = useNotificationTypes();
  const { data: prefs, isLoading: prefsLoading } = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();

  if (typesLoading || prefsLoading) {
    return <p className="py-6 text-sm text-muted-foreground">Loading…</p>;
  }
  if (!types || !prefs) {
    return (
      <div className="py-6">
        <Notice tone="bad">Your notification choices couldn&apos;t be loaded. Refresh the page to try again.</Notice>
      </div>
    );
  }

  const setType = (type: string, channel: Channel, value: boolean) =>
    update.mutate({ types: { [type]: { [channel]: value } } });

  return (
    <div>
      <SettingsSection
        title="How you're told"
        description="Turning one of these off stops the notices sent that way."
      >
        <div className="divide-y divide-border rounded-[3px] border border-border">
          {MASTER.map((m) => (
            <div key={m.field} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="text-[13px] font-medium">{m.title}</p>
                <p className="text-xs text-muted-foreground">{m.hint}</p>
              </div>
              <Switch
                checked={prefs[m.field]}
                onCheckedChange={(v: boolean) => update.mutate({ [m.field]: v })}
                aria-label={`${m.title} notifications`}
              />
            </div>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        title="What you're told about"
        description="A notice goes out only when both its own switch and the switch above it are on. Notices you turn off in the app also leave your list and the unread count."
      >
        <div className="overflow-x-auto rounded-[3px] border border-border">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-border bg-secondary/60 text-left">
                <th className="px-4 py-2.5 font-plexmono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Notice
                </th>
                {MASTER.map((m) => (
                  <th
                    key={m.channel}
                    className="w-24 px-4 py-2.5 text-center font-plexmono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    {m.short}
                  </th>
                ))}
              </tr>
            </thead>
            {groupTypes(types).map(([group, items]) => (
              <tbody key={group} className="border-b border-border last:border-b-0">
                <tr>
                  <th
                    colSpan={3}
                    className="px-4 pt-3 pb-1 text-left font-plexmono text-[10px] font-semibold uppercase tracking-[0.12em] text-primary"
                  >
                    {group}
                  </th>
                </tr>
                {items.map((t) => {
                  const choice = prefs.types[t.type] ?? { email: true, inApp: true };
                  return (
                    <tr key={t.type}>
                      <td className="px-4 py-2.5">
                        {t.label}
                        {!t.canTurnOff ? (
                          <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 font-plexmono text-[10px] uppercase text-muted-foreground">
                            Always on
                          </span>
                        ) : null}
                      </td>
                      {MASTER.map((m) => {
                        const masterOff = !prefs[m.field];
                        return (
                          <td key={m.channel} className="px-4 py-2.5 text-center">
                            <Switch
                              size="sm"
                              checked={t.canTurnOff ? choice[m.channel] : true}
                              disabled={!t.canTurnOff}
                              className={masterOff && t.canTurnOff ? "opacity-50" : undefined}
                              onCheckedChange={(v: boolean) => setType(t.type, m.channel, v)}
                              aria-label={`${t.label}: ${m.short.toLowerCase()}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
        {!prefs.emailNotifications || !prefs.inAppNotifications ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Faded switches are under a channel you&apos;ve turned off; your choice is kept for when you turn it back
            on.
          </p>
        ) : null}
      </SettingsSection>
    </div>
  );
}
