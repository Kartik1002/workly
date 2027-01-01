// The frame around signed-in pages: sidebar, top bar and content.

import { type ReactNode, Suspense } from "react";

import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationMenu } from "@/features/notifications/notification-menu";
import { NewTaskButton } from "@/features/tasks/new-task-button";

import { AppSidebar } from "./app-sidebar";
import { Breadcrumbs } from "./breadcrumbs";
import { DemoNotice } from "./demo-notice";
import { GlobalSearch } from "./global-search";
import { LiveUpdates } from "./live-updates";
import { UserMenu } from "./user-menu";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider>
      <LiveUpdates />
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-1 data-vertical:h-4 data-vertical:self-center" />
          <Suspense>
            <Breadcrumbs />
          </Suspense>
          <div className="ml-auto flex items-center gap-2">
            <GlobalSearch />
            <NewTaskButton />
            <NotificationMenu />
            <UserMenu />
          </div>
        </header>
        <div className="mx-auto w-full max-w-[90rem] flex-1 space-y-5 p-4 sm:p-6">
          <DemoNotice />
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
