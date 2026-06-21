"use client";

import { updateProject } from "@/app/api/orgs/[orgId]/projects/[projectId]/api";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Separator } from "@/components/ui/separator";
import type { Project } from "@/db";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ProjectFormFields } from "../ProjectFormFields";
import {
  ProjectFormData,
  projectFormSchemaFactory,
} from "../project-form-schema";

export { EditProjectForm };

const EditProjectForm: React.FC<{
  project: Project;
  onSuccess: () => void;
  onCancel: () => void;
}> = ({ project, onSuccess, onCancel }) => {
  const t = useTranslations("createProjectForm");
  const globalT = useTranslations();
  const tValidation = useTranslations("validation");
  const schema = projectFormSchemaFactory((key: string) => {
    return tValidation.raw(key) || key;
  });

  const router = useRouter();

  const form = useForm<ProjectFormData>({
    mode: "onTouched",
    resolver: zodResolver(schema),
    defaultValues: {
      projectFullName: project.name,
      projectNumber: project.projectNumber ?? undefined,
      projectDisplayName: project.displayName,
      clientType: project.clientType ?? "",
      address: project.address ?? "",

      startDate: project.startDate ? new Date(project.startDate) : null,
      endDate: project.endDate ? new Date(project.endDate) : null,
      projectValue: project.value ?? null,
      currency: project.currency ?? "USD",
    },
  });

  const onSubmit = async (data: ProjectFormData) => {
    try {
      await updateProject(project.orgId, project.id, data);
      toast.success(t("projectUpdatedSuccessfully"));
      router.refresh();
      onSuccess();
    } catch {
      toast.error(globalT("error"));
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col overflow-hidden"
      >
        <ProjectFormFields />
        <Separator />
        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={form.formState.isSubmitting}
          >
            {globalT("cancel")}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {t("saveChanges")}
          </Button>
        </div>
      </form>
    </Form>
  );
};
