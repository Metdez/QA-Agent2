"use client";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { FC, ReactNode } from "react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export type DropdownMenuToggleItemProps = {
  label: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
};

export const DropdownMenuToggleItem: FC<DropdownMenuToggleItemProps> = ({
  label,
  checked,
  onCheckedChange,
  disabled = false,
  icon,
  className,
}) => {
  const handleToggle = () => {
    if (disabled) return;
    onCheckedChange(!checked);
  };

  return (
    <DropdownMenuItem
      disabled={disabled}
      onSelect={(event) => event.preventDefault()}
      onClick={handleToggle}
      className={cn("gap-2", className)}
    >
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="pointer-events-none data-[state=unchecked]:bg-[oklch(0.565793_0.016112_268.381)]"
        aria-label={typeof label === "string" ? label : "Toggle option"}
      />
      {icon}
      <span className="text-gray-800 text-base">{label}</span>
    </DropdownMenuItem>
  );
};
