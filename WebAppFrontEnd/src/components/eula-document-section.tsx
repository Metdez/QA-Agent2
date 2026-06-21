import type { ReactNode } from "react";

export const extLinkClassName = "text-blue-600 underline hover:text-blue-800";

export const EulaSection = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <>
    <h2 className="font-semibold">{title}</h2>
    {children}
  </>
);
