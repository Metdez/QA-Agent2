import { FieldEvent } from "@/components/fieldEvents/FieldEvent/FieldEvent";
import { authorizeUser } from "@/lib/auth";

const FieldEventPage = async ({
  params,
}: {
  params: Promise<{ org: string; project: string; fieldEventId: string }>;
}) => {
  const { fieldEventId, org: orgId, project: projectId } = await params;
  await authorizeUser(orgId);

  return (
    <FieldEvent
      fieldEventId={fieldEventId}
      orgId={orgId}
      projectId={projectId}
    />
  );
};

export default FieldEventPage;
