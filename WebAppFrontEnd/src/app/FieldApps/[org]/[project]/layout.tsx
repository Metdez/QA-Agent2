"use client";

import { AnimatedLogo } from "@/components/AnimatedLogo";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ReactNode, useEffect, useState } from "react";

// Custom hook to manage body overflow
export const usePreventScroll = (isActive: boolean) => {
  useEffect(() => {
    if (isActive) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isActive]);
};

// Types
export type RecordingState =
  | "idle"
  | "recording"
  | "paused"
  | "playing"
  | "completed"
  | "confirmDelete"
  | "camera"
  | "confirmDeletePhotos"
  | "imageModal";

// Full Screen Overlay Component
export const FullScreenOverlay = ({
  children,
  zIndex = 50,
}: {
  children: ReactNode;
  zIndex?: number;
}) => (
  <>
    {/* Gray overlay with blur - full screen */}
    <div
      className="fixed inset-0 bg-foreground/10 backdrop-blur-sm"
      style={{ zIndex: zIndex - 1 }}
    />

    {/* Content */}
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex }}
    >
      {children}
    </div>
  </>
);

// Processing Overlay Component
export const ProcessingOverlay = ({
  isProcessing,
}: {
  isProcessing: boolean;
}) => {
  const t = useTranslations("fieldEvents.shared");
  usePreventScroll(isProcessing);

  if (!isProcessing) return null;

  return (
    <FullScreenOverlay zIndex={50}>
      <div className="text-center">
        <div className="mb-6">
          <AnimatedLogo />
        </div>
        <h3 className="text-foreground text-sm sm:text-base font-medium mb-2">
          {t("processing")}
        </h3>
      </div>
    </FullScreenOverlay>
  );
};

// Success Overlay Component
export const SuccessOverlay = ({
  isSuccess,
  homeLink,
}: {
  isSuccess: boolean;
  homeLink: string;
}) => {
  const globalT = useTranslations();
  const t = useTranslations("fieldEvents.shared");
  usePreventScroll(isSuccess);

  if (!isSuccess) return null;

  return (
    <FullScreenOverlay zIndex={60}>
      {/* Success Content Container - centered */}
      <div className="flex flex-col items-center gap-6">
        {/* Checkmark Icon */}
        <div className="w-[60px] h-[60px] flex items-center justify-center">
          <svg
            className="w-12 h-12 text-[#004D7F]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>

        {/* Success Text */}
        <h3 className="text-foreground text-[18px] font-semibold leading-[28px] text-center whitespace-nowrap">
          {t("submissionSuccessful")}
        </h3>
      </div>

      {/* Field Apps Button - positioned absolutely */}
      <Link
        href={homeLink}
        className="absolute top-16 right-8 flex items-center gap-2.5 text-foreground hover:text-foreground/70 transition-colors"
      >
        <div className="w-[18px] h-[18px]">
          <svg
            className="w-full h-full"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
        </div>
        <span className="text-[16px] font-medium leading-[24px] whitespace-nowrap">
          {globalT("back")}
        </span>
      </Link>
    </FullScreenOverlay>
  );
};

// Error Display Component
export const ErrorDisplay = ({
  error,
  onDismiss,
}: {
  error: string | null;
  onDismiss: () => void;
}) => {
  if (!error) return null;

  return (
    <div className="bg-red-50 border border-red-200 rounded-[10px] p-3 sm:p-4">
      <div className="flex justify-between items-start">
        <div className="flex-1 min-w-0">
          <p className="text-red-800 text-[14px] sm:text-[16px] leading-[16px] sm:leading-[20px] font-medium">
            Error
          </p>
          <p className="text-red-600 text-[10px] sm:text-[14px] leading-[14px] sm:leading-[16px] mt-1 break-words">
            {error}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="text-red-400 hover:text-red-600 text-lg font-bold ml-2 flex-shrink-0"
        >
          ×
        </button>
      </div>
    </div>
  );
};

// Form Layout Container
export const FormLayout = ({ children }: { children: ReactNode }) => (
  <div className="max-w-2xl mx-auto relative">{children}</div>
);

// Form Container
export const FormContainer = ({ children }: { children: ReactNode }) => (
  <div className="bg-card rounded-[10px] border border-border p-6 sm:p-8 relative">
    {children}
  </div>
);

// Form Header Component
export const FormHeader = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <div className="mt-4 sm:mt-6 mb-6 sm:mb-8">
    <h1 className="text-[24px] sm:text-[30px] font-semibold text-foreground tracking-[-0.225px] leading-[30px] sm:leading-[36px] mb-3 sm:mb-4">
      {title}
    </h1>
    <p className="text-[14px] sm:text-[16px] text-muted-foreground leading-[20px] sm:leading-[24px]">
      {description}
    </p>
  </div>
);

// Form Section Component
export const FormSection = ({
  title,
  children,
  required = false,
}: {
  title: string;
  children: ReactNode;
  required?: boolean;
}) => (
  <div className="space-y-3 sm:space-y-4">
    <h2 className="text-[16px] sm:text-[18px] font-semibold text-foreground leading-[24px] sm:leading-[28px]">
      {title}
      {required && <span className="text-red-600"> *</span>}
    </h2>
    {children}
  </div>
);

// Form Sections Container
export const FormSections = ({ children }: { children: ReactNode }) => (
  <div className="space-y-6 sm:space-y-8">{children}</div>
);

// Text Field Component
export const TextField = ({
  value,
  onChange,
  placeholder,
  required = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
}) => (
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    required={required}
    className="w-full h-9 px-3 py-2 bg-card border border-input rounded-md text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
  />
);

// Text Area Field Component
export const TextAreaField = ({
  value,
  onChange,
  placeholder,
  height = "h-[100px] sm:h-[120px] md:h-[150px]",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  height?: string;
}) => (
  <Textarea
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className={`w-full bg-card border border-input rounded-md text-[14px] text-foreground leading-[20px] sm:leading-[24px] p-3 sm:p-4 resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${height}`}
  />
);

// Select Field Component
export const SelectField = ({
  value,
  onValueChange,
  placeholder,
  options,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) => (
  <Select value={value} onValueChange={onValueChange}>
    <SelectTrigger className="w-full border border-input rounded-md">
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent className="min-w-[var(--radix-select-trigger-width)] px-6">
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

// Grouped Select Field Component
export const GroupedSelectField = ({
  value,
  onValueChange,
  placeholder,
  groups,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  groups: { label: string; options: { value: string; label: string }[] }[];
}) => (
  <Select value={value} onValueChange={onValueChange}>
    <SelectTrigger className="w-full border border-input rounded-md">
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent className="min-w-[var(--radix-select-trigger-width)] px-6">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="px-2 py-1.5 text-sm font-medium text-muted-foreground">
            {group.label}
          </div>
          {group.options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </div>
      ))}
    </SelectContent>
  </Select>
);

// Command Grouped Select Field Component
export const CommandGroupedSelectField = ({
  value,
  onValueChange,
  placeholder,
  groups,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  groups: { label: string; options: { value: string; label: string }[] }[];
}) => {
  const [open, setOpen] = useState(false);

  const selectedOption = groups
    .flatMap((group) => group.options)
    .find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between border border-input rounded-md text-[14px]"
        >
          {selectedOption ? selectedOption.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search..." />
          <CommandList className="max-h-[300px]">
            <CommandEmpty className="py-6 text-center">
              No results found.
            </CommandEmpty>
            {groups.map((group) => (
              <CommandGroup
                key={group.label}
                heading={group.label}
                className="[&_[cmdk-group-heading]]:text-sm"
              >
                {group.options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    onSelect={(currentValue) => {
                      onValueChange(currentValue === value ? "" : currentValue);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={`mr-2 h-4 w-4 ${
                        value === option.value ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// Simple Command Select Field Component
export const SimpleCommandSelectField = ({
  value,
  onValueChange,
  placeholder,
  options,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) => {
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between border border-input rounded-md text-[14px]"
        >
          {selectedOption ? selectedOption.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandList className="max-h-[300px]">
            <CommandEmpty className="py-6 text-center">
              No results found.
            </CommandEmpty>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.value}
                onSelect={(currentValue) => {
                  onValueChange(currentValue === value ? "" : currentValue);
                  setOpen(false);
                }}
              >
                <Check
                  className={`mr-2 h-4 w-4 ${
                    value === option.value ? "opacity-100" : "opacity-0"
                  }`}
                />
                {option.label}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// Unified Dropdown Component
export const DropdownField = ({
  value,
  onValueChange,
  placeholder,
  options,
  groups,
}: {
  value: string | null;
  onValueChange: (value: string) => void;
  placeholder: string;
  options?: { value: string; label: string }[];
  groups?: { label: string; options: { value: string; label: string }[] }[];
}) => {
  const tShared = useTranslations("fieldEvents.shared");
  const [open, setOpen] = useState(false);
  const hasGroups = groups && groups.length > 0;
  const allOptions = hasGroups
    ? groups.flatMap((group) => group.options)
    : options || [];
  const selectedOption = allOptions.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between border border-input rounded-md text-[14px]"
        >
          {selectedOption ? selectedOption.label : placeholder}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          {hasGroups && (
            <CommandInput placeholder={tShared("dropdownSearch")} />
          )}
          <CommandList className="max-h-[300px]">
            <CommandEmpty className="py-6 text-center">
              {tShared("dropdownNoResults")}
            </CommandEmpty>
            {hasGroups
              ? groups.map((group) => (
                  <CommandGroup
                    key={group.label}
                    heading={group.label}
                    className="[&_[cmdk-group-heading]]:text-sm"
                  >
                    {group.options.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        onSelect={(currentValue) => {
                          onValueChange(
                            currentValue === value ? "" : currentValue,
                          );
                          setOpen(false);
                        }}
                      >
                        <Check
                          className={`mr-2 h-4 w-4 ${
                            value === option.value ? "opacity-100" : "opacity-0"
                          }`}
                        />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))
              : allOptions.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    onSelect={(currentValue) => {
                      onValueChange(currentValue === value ? "" : currentValue);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={`mr-2 h-4 w-4 ${
                        value === option.value ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    {option.label}
                  </CommandItem>
                ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// Loading Spinner Component
export const LoadingSpinner = () => (
  <div className="h-full flex items-center justify-center">
    <div className="text-center">
      <div className="flex space-x-1 justify-center mb-2">
        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
        <div
          className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "0.1s" }}
        />
        <div
          className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "0.2s" }}
        />
      </div>
    </div>
  </div>
);

// Submit Button Component
export const SubmitButton = ({
  onClick,
  disabled,
  children,
  className = "",
}: {
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
  className?: string;
}) => (
  <div className="mt-6 sm:mt-8">
    <Button
      onClick={onClick}
      className={`w-full py-2 sm:py-2.5 rounded-[10px] flex items-center justify-center transition-all text-sm sm:text-base ${className} ${
        disabled
          ? "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
          : "bg-[#1e4c7b] hover:bg-[#1e4c7b]/90 text-white"
      }`}
      disabled={disabled}
    >
      {children}
    </Button>
  </div>
);

// Utility function for formatting time
export const formatTime = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

// Main Layout Component
export default function FieldAppsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-muted rounded-[10px] py-4 h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4">{children}</div>
    </div>
  );
}
