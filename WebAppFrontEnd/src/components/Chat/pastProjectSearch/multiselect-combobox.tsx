"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export { MultiselectCombobox };
export type { Item };

interface Item {
  value: string;
  label: string;
}

interface MultiselectComboboxProps {
  data: Item[];
  name: string;
  placeholder: string;
  selected: Item[];
  setSelected: (items: Item[]) => void;
}

function MultiselectCombobox({
  data,
  name,
  placeholder,
  selected,
  setSelected,
}: MultiselectComboboxProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-48 justify-between"
        >
          {selected.length ? selected.map((s) => s.label).join(", ") : name}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-0">
        <Command>
          <CommandInput placeholder={placeholder} className="h-9" />
          <CommandList>
            <CommandEmpty>{placeholder}</CommandEmpty>
            <CommandGroup>
              {data.map((item) => {
                const isSelected = selected.some((f) => f.value === item.value);

                return (
                  <CommandItem
                    key={item.value}
                    value={item.value}
                    onSelect={() => {
                      setSelected(
                        isSelected
                          ? selected.filter((f) => f.value !== item.value)
                          : [...selected, item],
                      );
                    }}
                  >
                    {item.label}
                    <Check
                      className={cn(
                        "ml-auto",
                        isSelected ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
