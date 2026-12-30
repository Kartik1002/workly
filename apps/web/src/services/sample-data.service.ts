import { getDb, respond, toProject } from "@/mocks/db";
import type { SampleProject } from "@/types/project";
import type { SampleUser } from "@/types/user";

/** People and projects of the sample tasks. Remove together with those: real ones come from the API. */
export function listSamplePeople(): Promise<SampleUser[]> {
  return respond(getDb().users);
}

export function listSampleProjects(): Promise<SampleProject[]> {
  return respond(getDb().projects.map(toProject));
}
