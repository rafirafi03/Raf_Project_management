import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/common/states";
import { ProjectsView } from "@/components/projects/projects-view";

export const metadata: Metadata = { title: "My Projects" };

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageSkeleton cards={0} />}>
      <ProjectsView />
    </Suspense>
  );
}
