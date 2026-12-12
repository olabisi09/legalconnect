import { AppSidebar } from "@/components/app-sidebar";
import { RouteGuard } from "@/components/permission-guard";
import { SiteHeader } from "@/components/site-header";
import { SessionSync } from "@/components/session-sync";
import { LiveEvents } from "@/components/live-events";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <SessionSync />
      <LiveEvents />
      <AppSidebar />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4  md:gap-6 p-4 lg:p-6">
              <RouteGuard>{children}</RouteGuard>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
