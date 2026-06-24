import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export default function StatusHeader({
  hasAccSession,
  hasMicrosoftSession,
}: {
  hasAccSession: boolean;
  hasMicrosoftSession: boolean;
}) {
  const t = useTranslations("integrations.integrationStatus");
  const integrations = [
    {
      name: "Autodesk",
      connected: hasAccSession,
    },
    {
      name: "Sharepoint",
      connected: hasMicrosoftSession,
    },
  ];

  return (
    <div className="rounded-md border p-8 w-full">
      <div className="space-y-1">
        {integrations.map((integration) => (
          <p key={integration.name} className="font-medium text-xl">
            {t("currentStatus", { integration: integration.name })}{" "}
            <span
              className={cn(
                "lowercase",
                integration.connected ? "text-green-500" : "text-red-500",
              )}
            >
              {integration.connected ? t("connected") : t("notConnected")}
            </span>
          </p>
        ))}
      </div>
      {integrations.some((integration) => integration.connected) && (
        <div className="mt-4 space-y-2">
          {integrations.some((integration) => integration.connected) && (
            <p className="text-muted-foreground text-xl">
              {t("selectProject", {
                integration: integrations
                  .filter((integration) => integration.connected)
                  .map((integration) => integration.name)
                  .join(", "),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
