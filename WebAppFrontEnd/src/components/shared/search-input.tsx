import type { KeyboardEventHandler } from "react";
import { cn } from "@/lib/utils";
import { SearchIcon } from "../icons/SearchIcon";
import { Input } from "../ui/input";

type SearchInputProps = {
  searchTerm: string;
  placeholder: string;
  setSearchTerm: (value: string) => void;
  className?: string;
  /** e.g. stopPropagation inside DropdownMenu so typing doesn’t steal focus */
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
};

function SearchInput({
  searchTerm,
  setSearchTerm,
  placeholder,
  className,
  onKeyDown,
}: SearchInputProps) {
  return (
    <div className={cn("flex w-full items-center", className)}>
      <div className="border-gray-500 flex w-full min-h-9 items-center gap-2 rounded-sm border bg-card px-2 shadow-xs">
        <SearchIcon className="text-muted-foreground ml-2 size-5" />
        <Input
          type="text"
          placeholder={placeholder}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={onKeyDown}
          className="h-full border-0 bg-transparent py-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
      </div>
    </div>
  );
}

export default SearchInput;
