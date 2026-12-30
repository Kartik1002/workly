import { getDb, respond } from "@/mocks/db";
import type { SampleUser } from "@/types/user";

/** People inside the sample projects and tasks. Remove together with those: real people come from employees.service. */
export function listSamplePeople(): Promise<SampleUser[]> {
  return respond(getDb().users);
}
