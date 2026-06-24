import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export { ConditionalTooltip };

type Props = {
  children: React.ReactNode;
  tooltip?: React.ReactNode;
};

const ConditionalTooltip: React.FC<Props> = ({ children, tooltip }) =>
  tooltip ? (
    <Tooltip>
      <TooltipTrigger>{children}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  ) : (
    children
  );
