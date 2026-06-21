"use client";

import { AlertDialogFooter } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Separator } from "@/components/ui/separator";
import { createProject } from "@/app/api/orgs/[orgId]/projects/api";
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

export { CreateProjectForm };

const CreateProjectForm: React.FC<{
  orgId: string;
  onSuccess: () => void;
  onCancel: () => void;
}> = ({ orgId, onSuccess, onCancel }) => {
  const t = useTranslations("createProjectForm");
  const globalT = useTranslations();
  const tValidation = useTranslations("validation");
  const createProjectSchema = projectFormSchemaFactory((key: string) => {
    return tValidation.raw(key) || key;
  });

  const router = useRouter();

  const form = useForm<ProjectFormData>({
    mode: "onTouched",
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      projectFullName: "",
      projectNumber: undefined,
      projectDisplayName: "",
      clientType: "",
      address: "",

      startDate: undefined,
      endDate: undefined,
      projectValue: undefined,
      currency: "USD",
    },
  });

  const onSubmit = async (data: ProjectFormData) => {
    try {
      await createProject(orgId, data);
      toast.success(t("projectCreatedSuccessfully"));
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
        <AlertDialogFooter className="pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={form.formState.isSubmitting}
          >
            {globalT("cancel")}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {globalT("createProject")}
          </Button>
        </AlertDialogFooter>
      </form>
    </Form>
  );
};

export default CreateProjectForm;
