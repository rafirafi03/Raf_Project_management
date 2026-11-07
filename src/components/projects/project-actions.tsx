"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { useData } from "@/components/providers/data-provider";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ProjectView } from "@/lib/finance";
import { cn } from "@/lib/utils";

export function useDeleteProject() {
  const { actions } = useData();
  return async (project: Pick<ProjectView, "id" | "project_name">) => {
    try {
      await actions.deleteProject(project.id);
      toast.success("Project deleted", { description: project.project_name });
    } catch (e) {
      toast.error("Couldn't delete the project", { description: e instanceof Error ? e.message : undefined });
      throw e;
    }
  };
}

export function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
  onDeleted,
}: {
  project: ProjectView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const remove = useDeleteProject();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete “${project.project_name}”?`}
      description={
        <>
          This permanently removes the project, its {project.payments.length} payment
          {project.payments.length === 1 ? "" : "s"} and its timeline. Dashboard and reports will update immediately.
        </>
      }
      confirmLabel="Delete project"
      onConfirm={async () => {
        await remove(project);
        onDeleted?.();
      }}
    />
  );
}

export function ProjectRowActions({ project }: { project: ProjectView }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  return (
    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}
          aria-label={`Actions for ${project.project_name}`}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => router.push(`/projects/${project.id}`)}>
            <ExternalLink /> Open
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/projects/${project.id}/edit`)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirm(true)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteProjectDialog project={project} open={confirm} onOpenChange={setConfirm} />
    </div>
  );
}

export function ProjectLink({ project, className }: { project: ProjectView; className?: string }) {
  return (
    <Link href={`/projects/${project.id}`} className={cn("font-medium hover:underline", className)}>
      {project.project_name}
    </Link>
  );
}
