import { useQuery } from "@tanstack/react-query";

import { listSamplePeople, listSampleProjects } from "@/services/sample-data.service";

/** Only for screens that still show sample tasks. */
export function useSamplePeople() {
  return useQuery({ queryKey: ["sample-people"], queryFn: listSamplePeople });
}

export function useSampleProjects() {
  return useQuery({ queryKey: ["sample-projects"], queryFn: listSampleProjects });
}
