import React from "react";

function ProjectActionsLAyout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col gap-y-4 overflow-hidden">
      {children}
    </div>
  );
}

export default ProjectActionsLAyout;
