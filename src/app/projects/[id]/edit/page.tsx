import type { Metadata } from "next";
import { EditProjectView } from "@/components/projects/edit-project-view";

export const metadata: Metadata = { title: "Edit Project" };

export default async function EditProjectPage({ params }: PageProps<"/projects/[id]/edit">) {
  const { id } = await params;
  return <EditProjectView id={id} />;
}
