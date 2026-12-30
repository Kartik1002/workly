import type { Option } from "@/lib/task-meta";

export const DEPARTMENT_OPTIONS: Option[] = ["Design", "Engineering", "Operations", "Quality"].map((name) => ({
  value: name,
  label: name,
}));
