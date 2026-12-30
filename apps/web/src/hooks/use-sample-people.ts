import { useQuery } from "@tanstack/react-query";

import { listSamplePeople } from "@/services/sample-people.service";

/** Only for screens that still show sample projects and tasks. */
export function useSamplePeople() {
  return useQuery({ queryKey: ["sample-people"], queryFn: listSamplePeople });
}
