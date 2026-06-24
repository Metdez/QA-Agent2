"use client";

import { BackLink } from "@/components/BackLink";
import { buildProjectUrl } from "@/lib/navigation";
import { use } from "react";

export default function Layout(props: {
  children: React.ReactNode;
  params: Promise<{ org: string; project: string }>;
}) {
  const { org, project } = use(props.params);
  const { children } = props;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <BackLink
        href={buildProjectUrl({
          orgId: org,
          projectId: project,
          path: "/FieldEventLog",
        })}
      />
      <div className="flex min-h-0 flex-1">{children}</div>
    </div>
  );
}
