"use client";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { usePathname } from "next/navigation";
import { Notifications } from "@/app/(dashboard)/dashboard/_components/notifications";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const pathname = usePathname();

  const routeMap: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/matters": "Matters",
    "/tasks": "Tasks",
    "/messages": "Messages",
    "/clients": "Clients",
    "/conflicts": "Conflict checks",
    "/reports": "Reports",
    "/reports/new": "New report",
    "/cases": "Cases",
    "/events": "Events",
    "/hearings": "Hearings",
    "/time": "Time & expenses",
    "/trust": "Trust accounting",
    "/billing": "Billing",
    "/audit-logs": "Audit logs",
    "/organizations": "Organizations",
    "/settings": "Settings",
    "/settings/payments": "Payments setup",
    "/platform": "Platform",
  };
  // The page itself, or else the section it's in (the longest match wins).
  const section = Object.keys(routeMap)
    .filter((route) => pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  const title = routeMap[pathname] ?? (section ? routeMap[section] : "Dashboard");
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center justify-between px-4 lg:gap-2 lg:px-6">
        <div className="flex items-center gap-1">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mx-2 data-[orientation=vertical]:h-4"
          />
          <h1 className="text-base font-medium">
            {title}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <Notifications />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
