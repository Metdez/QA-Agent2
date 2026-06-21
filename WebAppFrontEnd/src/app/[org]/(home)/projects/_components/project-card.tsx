import { Card, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { FilePlus, Repeat2 } from "lucide-react";
import Link from "next/link";

export { ProjectCard };

// this is to allow passing the icons as a string
// otherwise server component wouldnt allow for passing the lucide icons as props
const iconMap = {
  Repeat2,
  FilePlus,
} as const;

type IconName = keyof typeof iconMap;

type ProjectItem = {
  title: string;
  icon: IconName;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
};

function ProjectCard({ title, icon, onClick, href, disabled }: ProjectItem) {
  const Icon = iconMap[icon];

  const cardContent = (
    <Card
      onClick={disabled ? undefined : onClick}
      className={cn(
        "flex w-full items-center transition-all duration-300",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "cursor-pointer hover:shadow-md hover:border-gray-300",
      )}
    >
      <Icon className="size-6" />
      <CardTitle>{title}</CardTitle>
    </Card>
  );

  if (href) {
    return <Link href={href}>{cardContent}</Link>;
  }

  return cardContent;
}
