import { cn } from "@/lib/utils";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Square, SquareCheckBig } from "lucide-react";
import * as React from "react";

export function StyledCheckbox({
  checked,
  ...props
}: { checked: boolean } & React.ComponentPropsWithoutRef<
  typeof CheckboxPrimitive.Root
>) {
  return (
    <CheckboxPrimitive.Root
      checked={checked}
      className={cn(
        "peer h-5 w-5 shrink-0 rounded-sm border-0 bg-transparent flex items-center justify-center",
      )}
      {...props}
    >
      <Square className="h-5 w-5" />
      <CheckboxPrimitive.Indicator>
        <SquareCheckBig className="h-5 w-5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
