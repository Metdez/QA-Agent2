import React from "react";

export { SectionHeader };

const titleClassName =
  "text-[1.625rem] font-semibold leading-tight tracking-normal text-foreground";
const subtitleClassName = "text-muted-foreground text-sm";

/** Title + optional subtitle, rendered at a single uniform size. */
const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  className?: string;
}> = ({ title, subtitle, className }) => (
  <div className={className}>
    <h2 className={titleClassName}>{title}</h2>
    {subtitle && <p className={subtitleClassName}>{subtitle}</p>}
  </div>
);
