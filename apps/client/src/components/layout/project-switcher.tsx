// Menu for jumping to a project.

"use client";

import { ChevronsUpDown, FolderKanban } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import logoMark from "@/app/icon.svg";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { useProjects } from "@/hooks/use-projects";
import { useCurrentUser } from "@/providers/session-provider";

/** The rest are on the projects page. */
const MAX_PROJECTS = 12;

export function ProjectSwitcher() {
  const router = useRouter();
  const { organization } = useCurrentUser();
  const { data } = useProjects({ pageSize: MAX_PROJECTS });

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label="Switch project" />}>
            <Image src={logoMark} alt="" width={32} height={32} className="size-8 shrink-0" />
            <span className="grid flex-1 text-left leading-tight">
              <span className="truncate font-semibold tracking-tight">Workly</span>
              <span className="truncate text-xs text-muted-foreground">{organization.name}</span>
            </span>
            <ChevronsUpDown aria-hidden className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Go to project</DropdownMenuLabel>
              {data?.items.map((project) => (
                <DropdownMenuItem key={project.id} onClick={() => router.push(`/projects/${project.id}`)}>
                  <span className="w-9 font-mono text-xs text-muted-foreground">{project.key}</span>
                  <span className="truncate">{project.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/projects")}>
              <FolderKanban aria-hidden />
              All projects
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
