import React from "react";

export function HomeLayout({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 p-8 w-full">{children}</div>;
}
