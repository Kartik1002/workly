import { Bell, CalendarDays, CircleCheckBig, FolderKanban, LayoutDashboard, ListTodo, type LucideIcon, Settings, Trash2, Users } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/my-tasks", label: "My Tasks", icon: CircleCheckBig },
  { href: "/tasks", label: "All Tasks", icon: ListTodo },
  { href: "/team", label: "Team Members", icon: Users },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/trash", label: "Trash", icon: Trash2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Pages reached from elsewhere than the sidebar. */
const OTHER_LABELS: Record<string, string> = { "/profile": "Profile" };

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function getSectionLabel(href: string): string {
  return NAV_ITEMS.find((item) => item.href === href)?.label ?? OTHER_LABELS[href] ?? "Page";
}
