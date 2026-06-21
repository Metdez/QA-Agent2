import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useTranslations } from "next-intl";

type ToggleActiveProps = {
  statusFilter: "active" | "archived" | null;
  setStatusFilter: (value: "active" | "archived" | null) => void;
};

function ToggleActive({ statusFilter, setStatusFilter }: ToggleActiveProps) {
  const t = useTranslations();
  return (
    <ToggleGroup
      type="single"
      value={statusFilter ?? ""}
      onValueChange={(val: string | null) => {
        if (val === "active" || val === "archived") {
          setStatusFilter(val);
        } else {
          setStatusFilter(null);
        }
      }}
      className="bg-muted p-1 rounded-md inline-flex"
    >
      <ToggleGroupItem
        value="active"
        className="px-4 py-2 rounded-md flex-none w-auto data-[state=on]:bg-card data-[state=on]:shadow"
      >
        {t("active")}
      </ToggleGroupItem>
      <ToggleGroupItem
        value="archived"
        className="px-4 py-2 rounded-md flex-none w-auto data-[state=on]:bg-card data-[state=on]:shadow"
      >
        {t("archived")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export default ToggleActive;
