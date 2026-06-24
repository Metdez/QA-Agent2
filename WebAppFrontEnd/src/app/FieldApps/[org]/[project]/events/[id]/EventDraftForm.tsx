"use client";

import { SubmitFieldEventDraftPayload } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/[eventId]/route";
import { submitFieldEventDraft } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { FieldEvent, Project } from "@/db";
import { useAnalytics } from "@/hooks/use-analytics";
import { buildProjectUrl } from "@/lib/navigation";
import { AccInputs, initAccInputs } from "@/modules/autodesk/fieldEvent/data";
import { useMutation } from "@tanstack/react-query";
import { ChevronDownIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FC, useMemo, useState } from "react";
import {
  DropdownField,
  FormContainer,
  FormHeader,
  FormLayout,
  FormSection,
  FormSections,
  ProcessingOverlay,
  SuccessOverlay,
  TextAreaField,
  TextField,
} from "../../layout";

export { EventDraftForm };

const EventDraftForm: FC<{
  project: Project;
  draftData: FieldEvent;
  accInputs?: AccInputs;
  /** ACC project id from integrated_project (autodesk integration). Used for publishing issues. */
  autodeskProjectId?: string | null;
}> = ({ project, draftData, accInputs, autodeskProjectId }) => {
  const t = useTranslations("fieldEvents.update");
  const tRoot = useTranslations();
  const { trackCoreFeatureEvent } = useAnalytics();
  const [isSuccess, setIsSuccess] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // Initialize form state with existing data or defaults
  const [title, setTitle] = useState(draftData.title);
  const [location, setLocation] = useState(draftData.location ?? "");
  const [dueDate, setDueDate] = useState(draftData.dueDate);
  const [description, setDescription] = useState(draftData.description);
  const [issueTypeId, setIssueTypeId] = useState(draftData.accIssueSubtypeId);
  const [rootCauseId, setRootCauseId] = useState(draftData.accRootCauseId);

  const accInputsData = useMemo(
    () => accInputs && initAccInputs(accInputs),
    [accInputs],
  );

  const submitMutation = useMutation({
    mutationFn: (payload: SubmitFieldEventDraftPayload) =>
      submitFieldEventDraft(project.orgId, project.id, draftData.id, payload),
    onSuccess: () => {
      trackCoreFeatureEvent("issue_report_submitted", {
        org: project.orgId,
        project: project.name,
        event_id: draftData.id,
        priority: draftData.priority,
        feature_area: "field_events",
      });
      setIsSuccess(true);
    },
  });

  const handleSubmit = () => {
    const payload: SubmitFieldEventDraftPayload = {
      title,
      location: location || null,
      dueDate,
      description,
      priority: draftData.priority,
      matchedPotentialRisk: draftData.matchedPotentialRisk,
      enlayeRiskClassification: draftData.enlayeRiskClassification,
      accIssueTypeId: issueTypeId,
      accRootCauseId: rootCauseId,
      accIssueSubtypeLabel: issueTypeId
        ? (accInputsData?.issueTypeIdToLabelMap.get(issueTypeId) ?? null)
        : null,
      accRootCauseLabel: rootCauseId
        ? (accInputsData?.rootCauseIdToLabelMap.get(rootCauseId) ?? null)
        : null,
      autodeskProjectId: autodeskProjectId ?? undefined,
    };
    submitMutation.mutate(payload);
  };

  const isProcessing = submitMutation.isPending;

  const isFormValid = () => {
    return (
      title.trim() !== "" &&
      (!accInputsData || issueTypeId !== null) &&
      description.trim() !== ""
    );
  };

  return (
    <FormLayout>
      <ProcessingOverlay isProcessing={isProcessing && !isSuccess} />
      <SuccessOverlay
        isSuccess={isSuccess}
        homeLink={buildProjectUrl({
          orgId: project.orgId,
          projectId: project.id,
          path: "/FieldEventLog",
        })}
      />
      <FormContainer>
        <FormHeader
          title={t("headerTitle")}
          description={t("headerDescription")}
        />
        <FormSections>
          <FormSection title={t("fieldEventTitle")} required>
            <TextField
              value={title}
              onChange={setTitle}
              placeholder={t("titlePlaceholder")}
              required
            />
          </FormSection>
          <FormSection title={t("location")}>
            <TextField
              value={location}
              onChange={setLocation}
              placeholder={t("locationPlaceholder")}
            />
          </FormSection>
          <FormSection title={t("dueDate")}>
            <DateSelector value={dueDate} setValue={setDueDate} />
          </FormSection>
          {accInputsData && (
            <FormSection title={t("issueType")} required>
              <DropdownField
                value={issueTypeId}
                onValueChange={setIssueTypeId}
                placeholder={t("selectIssueType")}
                groups={accInputsData.issueTypeGroups}
              />
            </FormSection>
          )}

          {accInputsData && (
            <FormSection title={t("rootCause")}>
              <DropdownField
                value={rootCauseId}
                onValueChange={setRootCauseId}
                placeholder={t("selectRootCause")}
                groups={accInputsData.rootCauseGroups}
              />
            </FormSection>
          )}

          <FormSection title={t("description")} required>
            <TextAreaField
              value={description}
              onChange={setDescription}
              placeholder={t("descriptionPlaceholder")}
            />
          </FormSection>
        </FormSections>
        <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
          <Button
            onClick={() => setShowConfirmSubmit(true)}
            disabled={!isFormValid()}
            className="w-full bg-[#1e4c7b] hover:bg-[#1e4c7b]/90 text-slate-50 py-2 sm:py-2.5 rounded-[10px] text-sm sm:text-base disabled:bg-slate-400 disabled:text-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="text-[16px] font-medium leading-[20px]">
              {t("submit")}
            </span>
          </Button>
        </div>
      </FormContainer>
      <ConfirmPopup
        open={showConfirmSubmit}
        onOpenChange={setShowConfirmSubmit}
        title={t("confirmSubmitTitle")}
        description={t("confirmSubmitDescription")}
        onConfirm={handleSubmit}
        confirmLabel={t("submit")}
        cancelLabel={tRoot("cancel")}
        confirmVariant="default"
      />
    </FormLayout>
  );
};

const DateSelector: React.FC<{
  value: Date | null;
  setValue: (date: Date | null) => void;
}> = ({ value, setValue }) => {
  const t = useTranslations("fieldEvents.update");
  const locale = useLocale();

  return (
    <div className="flex gap-4 items-end">
      <div className="flex flex-col gap-3">
        <Label htmlFor="date-picker" className="px-1">
          {t("dateLabel")}
        </Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              id="date-picker"
              className="w-36 justify-between font-normal"
            >
              {value
                ? new Date(value).toLocaleDateString(locale)
                : t("selectDate")}
              <ChevronDownIcon />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto overflow-hidden p-0" align="start">
            <Calendar
              mode="single"
              selected={value ? new Date(value) : undefined}
              captionLayout="dropdown"
              onSelect={(d) => {
                if (!d) return;
                const existing = value ? new Date(value) : new Date();
                existing.setFullYear(
                  d.getFullYear(),
                  d.getMonth(),
                  d.getDate(),
                );
                setValue(existing);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex flex-col gap-3">
        <Label htmlFor="time-picker" className="px-1">
          {t("timeLabel")}
        </Label>
        <Input
          type="time"
          id="time-picker"
          step="1"
          value={
            value?.toLocaleTimeString(locale, {
              hour12: false,
            }) ?? ""
          }
          onChange={(e) => {
            const [h, m, s] = e.target.value.split(":").map(Number);
            const existing = value ? new Date(value) : new Date();
            existing.setHours(h, m, s ?? 0, 0);
            setValue(existing);
          }}
          className="bg-card appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
        />
      </div>

      <Button
        className="bg-red-500 text-white hover:bg-red-600"
        onClick={() => setValue(null)}
      >
        {t("reset")}
      </Button>
    </div>
  );
};
