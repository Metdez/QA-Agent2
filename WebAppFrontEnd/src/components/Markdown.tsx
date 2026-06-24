import styles from "@/lib/markdown.module.scss";
import { formatText } from "@/lib/text-formatter";
import { cn } from "@/lib/utils";

export const Markdown = ({
  children: input,
  className,
}: {
  children: string;
  className?: string;
}) => (
  <div
    className={cn(
      styles.markdown,
      "text-sm leading-6 tracking-tight",
      className,
    )}
    dangerouslySetInnerHTML={{
      __html: formatText(input),
    }}
  />
);
