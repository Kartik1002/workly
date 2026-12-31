// Labels for the account status and skills of an employee.

import type { NamedItem } from "@workly/shared";

import { Chip, StatusDot } from "@/components/shared/badges";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AccountStatus({ isActive }: { isActive: boolean }) {
  return (
    <Chip>
      <StatusDot color={isActive ? "var(--status-completed)" : "var(--status-backlog)"} />
      {isActive ? "Active" : "Deactivated"}
    </Chip>
  );
}

export function SkillList({ skills, className }: { skills: NamedItem[]; className?: string }) {
  if (skills.length === 0) return <span className="text-muted-foreground">None</span>;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)}>
      {skills.map((skill) => (
        <li key={skill.id}><Badge variant="secondary" className="font-normal">{skill.name}</Badge></li>
      ))}
    </ul>
  );
}
