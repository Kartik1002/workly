// People who can be chosen in a task's fields.

import { useProjectMembers } from "@/hooks/use-projects";
import { type Option, toOptions } from "@/lib/task-meta";

/** Active people of the project's team: the only ones the API accepts on a task. */
export function useTeamOptions(projectId: string | undefined): Option[] {
  const { data = [] } = useProjectMembers(projectId ?? "", projectId !== undefined);
  return toOptions(data.filter((member) => member.isActive).map((member) => member.user));
}

/** Keeps someone who has left the project visible on the work they finished. */
export function withCurrent(options: Option[], current: { id: string; name: string }[]): Option[] {
  const missing = current.filter((person) => !options.some((option) => option.value === person.id));
  return [...toOptions(missing), ...options];
}
