import { MockNotificationsPanel } from "@/components/Notifications/MockNotificationsPanel";
import NotificationModal from "@/components/Notifications/NotificationModal";
import { NotificationPreferencesForm } from "@/components/Notifications/NotificationPreferencesForm";
import { getOrganizationById } from "@/db/queries";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

/**
 * Notifications page with a modern 2-column responsive layout:
 * - Left column (sticky): preferences.
 * - Right column: feed (with its own scroll).
 * - Dev section: temporary mock buttons for all producers.
 */
export default async function NotificationsPage(props: {
  params: Promise<{ org: string; project: string }>;
}) {
  const { org: orgId, project: projectId } = await props.params;
  const org = await getOrganizationById(orgId);
  if (!org) return notFound();

  const t = await getTranslations();

  return (
    <div className="container mx-auto h-full min-h-0 overflow-auto px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold">
        {t("notifications.title")}
      </h1>

      <div className="grid items-start gap-6">
        <aside>
          <div className="bg-card rounded-2xl border p-4 shadow-sm md:p-5">
            <NotificationPreferencesForm />
          </div>
        </aside>
        <section className="bg-card rounded-2xl border p-0 shadow-sm">
          <div className="overflow-y-auto p-4 md:p-6">
            <NotificationModal />
          </div>
        </section>
      </div>

      {/* Dev / Mock actions */}
      {org.isInternal && (
        <div className="mt-8">
          <MockNotificationsPanel
            organizationId={orgId}
            projectId={projectId}
          />
        </div>
      )}
    </div>
  );
}
