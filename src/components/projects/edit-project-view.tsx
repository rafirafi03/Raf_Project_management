"use client";

import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { useData } from "@/components/providers/data-provider";
import { buttonVariants } from "@/components/ui/button";
import { ProjectForm } from "./project-form";

export function EditProjectView({ id }: { id: string }) {
  const { status, error, reload, getProject } = useData();
  const project = getProject(id);

  if (status === "loading") return <PageSkeleton cards={0} />;
  if (status === "error") return <ErrorState message={error ?? "Unknown error"} onRetry={reload} />;
  if (!project)
    return (
      <div className="surface-card">
        <EmptyState
          icon={FileQuestion}
          title="Project not found"
          action={
            <Link href="/projects" className={buttonVariants({ variant: "outline" })}>
              Back to My Projects
            </Link>
          }
        />
      </div>
    );

  return (
    <>
      <PageHeader
        back={{ href: `/projects/${project.id}`, label: project.project_name }}
        title="Edit project"
        description="Changes recalculate every total, chart and report."
      />
      {/* key resets the form if the underlying record changes */}
      <ProjectForm key={project.updated_at} project={project} />
    </>
  );
}
