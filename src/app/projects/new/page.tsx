import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata: Metadata = { title: "Add Project" };

export default function NewProjectPage() {
  return (
    <>
      <PageHeader
        back={{ href: "/projects", label: "My Projects" }}
        title="Add project"
        description="Enter everything once. Dashboard, analytics and reports update automatically."
      />
      <ProjectForm />
    </>
  );
}
