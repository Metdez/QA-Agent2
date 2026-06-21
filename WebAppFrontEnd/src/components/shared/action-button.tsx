import { LucideIcon } from "lucide-react";
import { Button } from "../ui/button";

export default function ActionButton({
  Icon,
  label,
  onClick,
  disabled,
}: {
  Icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      size="lg"
      className="flex w-fit items-center gap-4 p-6 shadow-md"
      onClick={onClick}
      disabled={disabled}
    >
      <Icon className="size-6" />
      <p>{label}</p>
    </Button>
  );
}
