"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, X } from "lucide-react";
import React, { useEffect, useRef } from "react";

export interface EditableText {
  value: string;
  setValue: (value: string) => void;
  handleSave: () => void;
  onEditComplete: () => void;
}

export const EditableText = ({
  value,
  setValue,
  handleSave,
  onEditComplete,
}: EditableText) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") {
      e.preventDefault();
      onEditComplete();
    }
  };

  return (
    <>
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        className="text-sm flex-1 bg-transparent border-none outline-none focus-visible:ring-0 focus-visible:ring-offset-0 px-0 h-auto"
      />
      <div className="flex items-center space-x-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={handleSave}
          aria-label="Confirm"
          className="h-6 w-6 p-0 text-green-600 hover:text-green-800 hover:bg-green-100 dark:hover:bg-green-900"
        >
          <Check className="w-4 h-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onEditComplete()}
          aria-label="Cancel"
          className="h-6 w-6 p-0 text-red-600 hover:text-red-800 hover:bg-red-100 dark:hover:bg-red-900"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    </>
  );
};
