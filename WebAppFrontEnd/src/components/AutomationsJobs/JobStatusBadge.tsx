import React from "react";
import type { AutomationJob } from "./types";

export { JobStatusBadge };

const statusClasses = (status: AutomationJob["status"]) => {
  if (status === "queued") return "bg-gray-100 text-gray-800";
  if (status === "processing") return "bg-yellow-100 text-yellow-800";
  if (status === "completed") return "bg-green-100 text-green-800";
  return "bg-red-100 text-red-800";
};

/** Coloured pill for an automation job's status (queued/processing/completed/failed). */
const JobStatusBadge: React.FC<{ status: AutomationJob["status"] }> = ({
  status,
}) => {
  const label =
    (status || "Unknown").charAt(0).toUpperCase() +
    (status || "Unknown").slice(1);

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClasses(
        status,
      )}`}
    >
      {label}
    </span>
  );
};
