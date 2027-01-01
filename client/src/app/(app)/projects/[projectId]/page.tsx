// Route /projects/:projectId: one project.

import type { Metadata } from "next";

import { ProjectDetails } from "@/features/projects/project-details";

export const metadata: Metadata = { title: "Project" };

export default function Page() {
  return <ProjectDetails />;
}
