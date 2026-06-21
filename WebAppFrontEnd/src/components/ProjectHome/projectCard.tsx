import { SVGProps } from "react";

type ProjectCardProps = {
  title: string;
  description: string;
  Icon: React.ComponentType<SVGProps<SVGSVGElement>>;
};

function ProjectCard({ title, description, Icon }: ProjectCardProps) {
  return (
    <div
      className="flex h-40 w-full flex-col items-center justify-center space-y-2 rounded-2xl border border-gray-300 bg-card px-4 py-4 shadow-md dark:border-gray-700 dark:bg-slate-800
    hover:shadow-lg hover:border-gray-400 transition-all duration-300"
    >
      <Icon className="dark:text-muted-foreground size-6" />
      <h1 className="dark:text-muted-foreground text-center align-middle text-sm leading-tight font-medium tracking-normal text-gray-700">
        {title}
      </h1>
      <p className="dark:text-muted-foreground text-center align-middle text-xs leading-tight font-normal tracking-normal text-gray-600">
        {description}
      </p>
    </div>
  );
}

export default ProjectCard;
