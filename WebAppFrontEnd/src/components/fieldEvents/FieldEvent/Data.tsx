import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PencilIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { StatusLabel } from "../StatusLabel";
import { DeleteFieldEventButton } from "./DeleteFieldEventButton";
import { FieldEventData } from "./FieldEvent";

export { Data };

const formatDate = (date: Date, locale: string) => {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).format(new Date(date));
};

const priorityLabel = (
  priority: FieldEventData["priority"],
  tNew: Awaited<ReturnType<typeof getTranslations>>,
) => {
  switch (priority) {
    case "HIGH":
      return tNew("priorityHigh");
    case "MEDIUM":
      return tNew("priorityMedium");
    case "LOW":
      return tNew("priorityLow");
  }
};

const Data = async ({ event }: { event: FieldEventData }) => {
  const locale = await getLocale();
  const t = await getTranslations("fieldEvents.data");
  const tNew = await getTranslations("fieldEvents.new");

  return (
    <Card className="w-full">
      <CardHeader className="flex justify-between">
        <CardTitle className="text-2xl font-bold">{event.title}</CardTitle>
        <DeleteFieldEventButton
          eventId={event.id}
          orgId={event.orgId}
          projectId={event.projectId}
        />
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="text-sm">
            <span className="font-semibold">{t("priority")}: </span>
            <span className="font-normal">
              {priorityLabel(event.priority, tNew)}
            </span>
          </div>
          <PencilIcon className="h-4 w-4 text-gray-700" />
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm">
            <span className="font-semibold">{t("status")}: </span>
            <StatusLabel className="inline-flex" status={event.status} />
          </div>
          <PencilIcon className="h-4 w-4 text-gray-700" />
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm">
            <span className="font-semibold">{t("description")}: </span>
            <span className="font-normal">{event.description}</span>
          </div>
          <PencilIcon className="h-4 w-4 text-gray-700" />
        </div>

        {event.location && (
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="font-semibold">{t("location")}: </span>
              <span className="font-normal">{event.location}</span>
            </div>
            <PencilIcon className="h-4 w-4 text-gray-700" />
          </div>
        )}
        {event.dueDate && (
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="font-semibold">{t("dueDate")}: </span>
              <span className="font-normal">
                {formatDate(event.dueDate, locale)}
              </span>
            </div>
            <PencilIcon className="h-4 w-4 text-gray-700" />
          </div>
        )}

        <div className="text-sm">
          <span className="font-semibold">{t("created")}: </span>
          <span className="font-normal">
            {formatDate(event.createdAt, locale)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold">{t("createdBy")}:</div>
          <div className="bg-muted rounded-lg border px-2 py-0.5">
            <span className="text-sm font-normal">
              {event.user.name || t("unknownUser")}
            </span>
          </div>
        </div>

        {event.accIssueSubtypeLabel && (
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="font-semibold">{t("issueSubtype")}: </span>
              <span className="font-normal">{event.accIssueSubtypeLabel}</span>
            </div>
            <PencilIcon className="h-4 w-4 text-gray-700" />
          </div>
        )}
        {event.accRootCauseLabel && (
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="font-semibold">{t("rootCause")}: </span>
              <span className="font-normal">{event.accRootCauseLabel}</span>
            </div>
            <PencilIcon className="h-4 w-4 text-gray-700" />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
