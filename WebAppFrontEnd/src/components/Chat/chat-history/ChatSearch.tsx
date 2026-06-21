import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

interface ChatSearchProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  total: number;
}

export function ChatSearch({
  searchTerm,
  setSearchTerm,
  total,
}: ChatSearchProps) {
  const t = useTranslations();
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="flex items-center gap-2 bg-muted p-2 rounded-full w-full max-w-md">
        <Search className="w-4 h-4 text-muted-foreground ml-2" />
        <Input
          type="text"
          placeholder={t("searchYourChats")}
          className="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
    </div>
  );
}
