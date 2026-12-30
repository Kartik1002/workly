import { createId, findOrThrow, getDb, includesText, respond, toProject } from "@/mocks/db";
import type { CreateProjectInput, Project, ProjectFilters } from "@/types/project";

export function listProjects(filters: ProjectFilters = {}): Promise<Project[]> {
  const projects = getDb()
    .projects.filter((project) => !filters.status || project.status === filters.status)
    .filter((project) => includesText(filters.search, project.name, project.client, project.key))
    .map(toProject);
  return respond(projects);
}

export async function getProject(id: string): Promise<Project> {
  return respond(toProject(findOrThrow(getDb().projects, id, "Project")));
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const db = getDb();
  if (db.projects.some((project) => project.key === input.key)) {
    throw new Error(`The key ${input.key} is already used by another project.`);
  }
  const record = { id: createId("p"), ...input };
  db.projects.unshift(record);
  return respond(toProject(record));
}
