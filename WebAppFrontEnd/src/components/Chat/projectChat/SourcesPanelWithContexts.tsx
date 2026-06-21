"use client";

import { getMessageContexts } from "@/app/api/orgs/[orgId]/projects/[projectId]/chats/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import React from "react";
import { SourcesPanel, type SourcesPanelProps } from "./SourcesPanel";

export { SourcesPanelWithContexts };

type Props = Omit<SourcesPanelProps, "data"> & {
  orgId: string;
  projectId: string;
  chatId: string;
  messageId: string;
};

const ContextItemSkeleton: React.FC = () => (
  <Card>
    <CardHeader>
      <Skeleton className="h-4 w-2/3" />
      <div className="flex justify-between pt-1">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-1/4" />
      </div>
    </CardHeader>
    <CardContent className="space-y-2">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
    </CardContent>
    <CardFooter>
      <Skeleton className="h-4 w-24" />
    </CardFooter>
  </Card>
);

const SourcesPanelWithContexts: React.FC<Props> = ({
  orgId,
  projectId,
  chatId,
  messageId,
  onClose,
  ...panelProps
}) => {
  const {
    data: contexts,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["messageContexts", orgId, projectId, chatId, messageId],
    queryFn: () => getMessageContexts(orgId, projectId, chatId, messageId),
  });

  if (isLoading) {
    return (
      <Card className="no-scrollbar flex h-full min-h-0 w-full flex-1 flex-col overflow-y-auto rounded-xl border p-4 shadow-lg">
        <div className="flex justify-end">
          <Button onClick={onClose} className="dark:text-white" variant="ghost">
            <X />
          </Button>
        </div>
        <div className="space-y-4">
          <ContextItemSkeleton />
          <ContextItemSkeleton />
          <ContextItemSkeleton />
        </div>
      </Card>
    );
  }

  if (isError || !contexts)
    return (
      <Card>
        <CardHeader>
          <CardTitle>Error</CardTitle>
        </CardHeader>
      </Card>
    );

  return <SourcesPanel {...panelProps} onClose={onClose} data={contexts} />;
};
