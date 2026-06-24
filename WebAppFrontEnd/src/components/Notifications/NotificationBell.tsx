"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { request } from "@/lib/request";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import NotificationModal from "./NotificationModal";

/**
 * Notification bell with unread counter and modal.
 * - Badge uses grid overlay (no absolute positioning issues).
 * - The dialog body scrolls independently of the page.
 * - We mark notifications as "seen" on CLOSE so "Latest" remains visible while open.
 */
export function NotificationBell() {
  const t = useTranslations();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: () =>
      request<{ count: number }>("/api/notifications/unread-count"),
    refetchInterval: 30_000,
  });

  /**
   * Handle modal open state changes.
   * We mark "seen" on close to avoid collapsing the "Latest" section too early.
   */
  const onOpenChange = async (open: boolean) => {
    if (!open) {
      try {
        await fetch("/api/notifications/seen", {
          method: "POST",
          keepalive: true,
        });
      } finally {
        queryClient.invalidateQueries({
          queryKey: ["notifications-unread-count"],
        });
      }
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="hover:bg-accent/50 inline-grid place-items-center border-none bg-transparent p-2 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          aria-label={t("notifications.title")}
          title={t("notifications.title")}
          size="icon"
        >
          <span className="col-start-1 row-start-1">
            <Bell className="size-5 text-white" />
          </span>
          {data && data.count > 0 ? (
            <span className="col-start-1 row-start-1 -mt-1 -mr-1 min-w-[18px] self-start justify-self-end rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white">
              {data.count > 99 ? "99+" : data.count}
            </span>
          ) : null}
        </Button>
      </DialogTrigger>

      {/* Make the content a container and let inner body scroll */}
      <DialogContent className="max-w-3xl overflow-hidden p-0">
        <DialogHeader className="bg-background/95 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 border-b px-6 py-4 backdrop-blur">
          <DialogTitle>{t("notifications.title")}</DialogTitle>
        </DialogHeader>

        {/* Scroll area for the modal body */}
        <div className="max-h-[min(80vh,calc(100dvh-6rem))] overflow-y-auto px-6 py-4">
          <NotificationModal
            onAnyChange={() =>
              queryClient.invalidateQueries({
                queryKey: ["notifications-unread-count"],
              })
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
