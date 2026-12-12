"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  RiFolderLine,
  RiGovernmentLine,
  RiReceiptLine,
  RiCalendarLine,
  RiFileSearchLine,
  RiScrollToBottomLine,
  RiSettings3Line,
  RiExpandUpDownLine,
  RiLogoutBoxRLine,
  RiHomeLine,
  RiTimeLine,
  RiBankCardLine,
  RiTaskLine,
  RiBarChartBoxLine,
  RiUserHeartLine,
  RiShieldUserLine,
  RiChat3Line,
} from "@remixicon/react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useInboxUnread } from "@/hooks/features/use-messages";
import { useAuthStore } from "@/store/auth-store";
import { useLogout } from "@/hooks/features/use-auth";
import { getInitials } from "@/lib/utils";
import { P, Permission } from "@/lib/permissions";
import { usePermission } from "@/hooks/use-permission";
import { canViewPayments, isPlatformStaff } from "@/lib/platform";

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  permission?: Permission;
  /** Highlight only on this exact path, not on pages below it. */
  exact?: boolean;
}

const practiceNav = [
  { title: "Dashboard", href: "/dashboard", icon: RiHomeLine },
  { title: "Case Management", href: "/cases", icon: RiFolderLine },
  { title: "Events", href: "/events", icon: RiCalendarLine },
  { title: "Tasks", href: "/tasks", icon: RiTaskLine },
  { title: "Messages", href: "/messages", icon: RiChat3Line },
  { title: "Clients", href: "/clients", icon: RiUserHeartLine },
  {
    title: "Conflict checks",
    href: "/conflicts",
    icon: RiShieldUserLine,
    permission: P.CONFLICT_CHECK,
  },
  {
    title: "Hearings",
    href: "/hearings",
    icon: RiFileSearchLine,
  },
  {
    title: "Time & Expenses",
    href: "/time",
    icon: RiTimeLine,
    permission: P.TIME_READ,
  },
];

const financeNav = [
  {
    title: "Trust Accounting",
    href: "/trust",
    icon: RiGovernmentLine,
    permission: P.TRUST_READ,
  },
  {
    title: "Billing",
    href: "/billing",
    icon: RiReceiptLine,
    permission: P.BILLING_READ,
  },
];

const firmNav = [
  { title: "Reports", href: "/reports", icon: RiBarChartBoxLine, permission: P.REPORTING_READ },
  {
    title: "Audit Logs",
    href: "/audit-logs",
    icon: RiScrollToBottomLine,
    // Same rule as the backend's firm audit log (AuthExpressions.ADMIN): firm admins only.
    permission: P.ORGANIZATION_USER_INVITE,
  },
];

/** Everyone's own settings, plus the firm's for admins. Exact match, so Payments setup lights up on its own. */
const settingsNav = { title: "Settings", href: "/settings", icon: RiSettings3Line, exact: true };

const paymentsNav = {
  title: "Payments setup",
  href: "/settings/payments",
  icon: RiBankCardLine,
};

/** LegalConnect's own staff belong to no firm, so they see only the platform screens. */
const platformNav = [
  { title: "Platform", href: "/platform", icon: RiBankCardLine },
  settingsNav,
];

function NavGroup({
  label,
  items,
  pathname,
}: {
  label: string;
  items: NavItem[];
  pathname: string;
}) {
  const { has } = usePermission();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="font-plexmono text-[10px] tracking-widest text-sidebar-foreground/45">
        {label}
      </SidebarGroupLabel>
      <SidebarMenu>
        {items
          .filter((x) => !x.permission || has(x.permission))
          .map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                isActive={item.exact ? pathname === item.href : pathname.startsWith(item.href)}
                render={
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.title}</span>
                    {item.href === "/messages" ? <UnreadMessagesBadge /> : null}
                  </Link>
                }
              />
            </SidebarMenuItem>
          ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

/** Unread case, team and direct messages; only asked for where the Messages link shows. */
function UnreadMessagesBadge() {
  const total = useInboxUnread().data?.total ?? 0;
  if (!total) return null;
  return (
    <span
      className="ml-auto rounded-full bg-lc-stamp px-1.5 font-plexmono text-[10px] leading-4 text-lc-paper"
      aria-label={`${total} unread message${total === 1 ? "" : "s"}`}
    >
      {total > 99 ? "99+" : total}
    </span>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user } = useAuthStore();
  const { mutate: logout, isPending: isLoggingOut } = useLogout();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-sidebar-foreground/40 font-plexmono text-[11px] font-semibold text-sidebar-foreground">
            LC
          </span>
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate font-newsreader text-sm font-medium text-sidebar-foreground">
              LegalConnect
            </span>
            <span className="font-plexmono text-[10px] text-sidebar-foreground/50">
              {user?.orgName || (isPlatformStaff(user) ? "Platform team" : "No organization")}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {isPlatformStaff(user) ? (
          <NavGroup label="PLATFORM" items={platformNav} pathname={pathname} />
        ) : (
          <>
            <NavGroup label="PRACTICE" items={practiceNav} pathname={pathname} />
            <NavGroup label="FINANCE" items={financeNav} pathname={pathname} />
            <NavGroup
              label="FIRM"
              items={[...firmNav, ...(canViewPayments(user) ? [paymentsNav] : []), settingsNav]}
              pathname={pathname}
            />
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton className="data-[state=open]:bg-sidebar-accent">
                    <Avatar className="h-6 w-6 rounded-sm">
                      <AvatarFallback className="rounded-sm bg-sidebar-accent text-[10px] text-sidebar-foreground">
                        {getInitials(`${user?.firstName} ${user?.lastName}`)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="truncate">
                      {user?.firstName} {user?.lastName}
                    </span>
                    <RiExpandUpDownLine className="ml-auto h-4 w-4 opacity-50" />
                  </SidebarMenuButton>
                }
              />

              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuItem
                  render={<Link href="/settings">Account settings</Link>}
                />
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={isLoggingOut}
                  onClick={() => {
                    logout(undefined);
                  }}
                  variant="destructive"
                >
                  <RiLogoutBoxRLine />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
