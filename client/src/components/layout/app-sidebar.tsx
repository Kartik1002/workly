// Main menu. It hides entries that the person has no permission for; the API enforces the rule.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useUnreadCount } from "@/hooks/use-notifications";
import { useCurrentUser } from "@/providers/session-provider";

import { isActivePath, NAV_ITEMS } from "./navigation";
import { ProjectSwitcher } from "./project-switcher";

function NavLinks({ pathname }: { pathname: string | null }) {
  const { setOpenMobile } = useSidebar();
  const { permissions } = useCurrentUser();
  const items = NAV_ITEMS.filter(({ permission }) => !permission || [permission].flat().some((item) => permissions.includes(item)));
  const unreadCount = useUnreadCount();

  return (
    <SidebarMenu>
      {items.map(({ href, label, icon: Icon }) => {
        const isActive = pathname !== null && isActivePath(pathname, href);
        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={isActive}
              tooltip={label}
              render={<Link href={href} aria-current={isActive ? "page" : undefined} onClick={() => setOpenMobile(false)} />}
            >
              <Icon aria-hidden className={isActive ? "text-primary" : "text-muted-foreground"} />
              <span>{label}</span>
            </SidebarMenuButton>
            {href === "/notifications" && unreadCount > 0 && (
              <SidebarMenuBadge aria-label={`${unreadCount} unread`}>{unreadCount}</SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <ProjectSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label="Main">
              {/* Dynamic routes have no path while prerendering, so links render first without a highlight. */}
              <Suspense fallback={<NavLinks pathname={null} />}>
                <ActiveNavLinks />
              </Suspense>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
