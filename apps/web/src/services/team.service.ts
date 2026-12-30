import { createId, findOrThrow, getDb, getLiveTasks, includesText, respond, toProjectRef } from "@/mocks/db";
import { today } from "@/lib/dates";
import type { MemberInput, TeamFilters, TeamMember, User } from "@/types/user";

function toTeamMember(user: User): TeamMember {
  return {
    ...user,
    projects: getDb()
      .projects.filter((project) => project.managerId === user.id || project.memberIds.includes(user.id))
      .map((project) => toProjectRef(project.id)),
    openTaskCount: getLiveTasks().filter(
      (task) => task.status !== "COMPLETED" && task.assigneeIds.includes(user.id),
    ).length,
  };
}

function assertEmailIsFree(email: string, exceptId?: string): void {
  if (getDb().users.some((user) => user.email === email && user.id !== exceptId)) {
    throw new Error("Another team member already uses this email.");
  }
}

export function listTeamMembers(filters: TeamFilters = {}): Promise<TeamMember[]> {
  const members = getDb()
    .users.filter((user) => !filters.department || user.department === filters.department)
    .filter((user) => !filters.role || user.role === filters.role)
    .filter((user) => includesText(filters.search, user.name, user.email, user.jobTitle, ...user.skills))
    .map(toTeamMember);
  return respond(members);
}

export async function addTeamMember(input: MemberInput): Promise<TeamMember> {
  assertEmailIsFree(input.email);
  const user: User = { ...input, id: createId("u"), location: "", joinedAt: today(), bio: "" };
  getDb().users.push(user);
  return respond(toTeamMember(user));
}

export async function updateTeamMember(id: string, input: MemberInput): Promise<TeamMember> {
  const user = findOrThrow(getDb().users, id, "Team member");
  assertEmailIsFree(input.email, id);
  Object.assign(user, input);
  return respond(toTeamMember(user));
}
