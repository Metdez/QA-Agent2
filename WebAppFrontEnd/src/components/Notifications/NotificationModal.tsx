"use client";

import { Markdown } from "@/components/Markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { request } from "@/lib/request";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

type Notification = {
  id: string;
  severity: "INFO" | "WARNING" | "URGENT";
  category: "REVIEW_REQUIRED" | "STATUS_UPDATE" | "PLATFORM_UPDATE" | "TIPS";
  title: string;
  body?: string | null;
  linkUrl?: string | null;
  createdAt: string;
  readAt?: string | null;
};

type NotificationsResponse = {
  items: Notification[];
  lastSeenAt?: string | null;
};

/**
 * Notification feed with "Latest" & "Previous".
 * Rules:
 * - Latest = UNREAD and (first visit in this view OR createdAt > lastSeenAt).
 * - We mark "seen" only on real page exit.
 * - Per-row actions: Mark as read / Delete. Bulk: Mark all as read.
 */
export default function NotificationModal({
  onAnyChange,
}: { onAnyChange?: () => void } = {}) {
  const t = useTranslations();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => request<NotificationsResponse>("/api/notifications"),
  });

  const markReadMutation = useMutation({
    mutationFn: (ids: string[]) =>
      request("/api/notifications/mark-read", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      onAnyChange?.();
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () =>
      request("/api/notifications/mark-all-read", {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      onAnyChange?.();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (payload: { ids?: string[]; deleteAllRead?: boolean }) =>
      request("/api/notifications", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      onAnyChange?.();
    },
  });

  const mountedAtRef = useRef<Date>(new Date());

  useEffect(() => {
    const markSeen = () => {
      try {
        fetch("/api/notifications/seen", { method: "POST", keepalive: true });
      } catch {
        if ("sendBeacon" in navigator) {
          navigator.sendBeacon(
            "/api/notifications/seen",
            new Blob(["{}"], { type: "application/json" }),
          );
        }
      }
    };
    const onPageHide = () => markSeen();
    const onBeforeUnload = () => markSeen();

    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);

  // Refresh from preferences form
  useEffect(() => {
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };
    window.addEventListener("notifications:refresh", handler);
    return () => window.removeEventListener("notifications:refresh", handler);
  }, [queryClient]);

  const items = data?.items ?? [];
  const lastSeen = data?.lastSeenAt ? new Date(data.lastSeenAt) : undefined;

  // Detect "first visit in this view"
  const isFirstVisitNow =
    // eslint-disable-next-line react-hooks/refs
    !lastSeen || (lastSeen && lastSeen < mountedAtRef.current);

  // Latest = UNREAD and (first visit → all unread; otherwise createdAt > lastSeen)
  const latest = items.filter((n: Notification) => {
    if (n.readAt) return false;
    if (isFirstVisitNow) return true;
    return lastSeen ? new Date(n.createdAt) > lastSeen : true;
  });

  const previous = items.filter((n: Notification) => !latest.includes(n));
  const hasAnyUnread = items.some((n: Notification) => !n.readAt);
  const hasAnyRead = items.some((n: Notification) => n.readAt);

  const markRead = (id: string) => {
    markReadMutation.mutate([id]);
  };

  const markAll = () => {
    markAllReadMutation.mutate();
  };

  const remove = (id: string) => {
    deleteMutation.mutate({ ids: [id] });
  };

  const deleteAllRead = () => {
    deleteMutation.mutate({ deleteAllRead: true });
  };

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{t("notifications.latest")}</h3>
          {hasAnyUnread && (
            <Button variant="outline" size="sm" onClick={markAll}>
              {t("notifications.markAllRead")}
            </Button>
          )}
        </div>
        <Card className="space-y-3 p-4">
          {latest.length ? (
            latest.map((n: Notification) => (
              <Row
                key={n.id}
                n={n}
                onMarkRead={() => markRead(n.id)}
                onDelete={() => remove(n.id)}
              />
            ))
          ) : (
            <p className="text-muted-foreground">
              {t("notifications.emptyLatest")}
            </p>
          )}
        </Card>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            {t("notifications.previous")}
          </h3>
          {hasAnyRead && (
            <Button variant="outline" size="sm" onClick={deleteAllRead}>
              {t("notifications.deleteAllRead")}
            </Button>
          )}
        </div>
        <Card className="space-y-3 p-4">
          {previous.length ? (
            previous.map((n: Notification) => (
              <Row
                key={n.id}
                n={n}
                onMarkRead={() => markRead(n.id)}
                onDelete={() => remove(n.id)}
              />
            ))
          ) : (
            <p className="text-muted-foreground">
              {t("notifications.emptyPrevious")}
            </p>
          )}
        </Card>
      </section>
    </div>
  );
}

/** Renders a severity pill with color coding (no custom variants needed). */
function SeverityBadge({ severity }: { severity: Notification["severity"] }) {
  const t = useTranslations();
  const base =
    "border-transparent px-2 py-0.5 text-[11px] font-medium leading-5";
  if (severity === "URGENT") {
    return (
      <Badge variant="destructive" className={base}>
        {t("urgent")}
      </Badge>
    );
  }
  if (severity === "WARNING") {
    return (
      <Badge
        className={`${base} bg-amber-500/15 text-amber-700 dark:text-amber-400`}
      >
        {t("warning", { default: "Warning" })}
      </Badge>
    );
  }
  // INFO
  return (
    <Badge
      className={`${base} bg-blue-500/15 text-blue-700 dark:text-blue-400`}
    >
      {t("info", { default: "Info" })}
    </Badge>
  );
}

/** Renders a category pill with neutral style. */
function CategoryBadge({ category }: { category: Notification["category"] }) {
  const t = useTranslations();
  const label =
    category === "REVIEW_REQUIRED"
      ? t("notifications.reviewRequired", { default: "Review required" })
      : category === "STATUS_UPDATE"
        ? t("notifications.statusUpdates", { default: "Status updates" })
        : category === "PLATFORM_UPDATE"
          ? t("notifications.platformUpdates", { default: "Platform updates" })
          : t("tools-and-tips", { default: "Tools & tips" });

  return (
    <Badge variant="outline" className="px-2 py-0.5 text-[11px] leading-5">
      {label}
    </Badge>
  );
}

/**
 * Single notification row.
 * Two badges (severity + category) precede the title.
 * Right-aligned actions container keeps buttons aligned consistently.
 */
function Row({
  n,
  onMarkRead,
  onDelete,
}: {
  n: Notification;
  onMarkRead: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations();

  return (
    <div className="flex items-center gap-3">
      {/* Content */}
      <div className="flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={n.severity} />
          <CategoryBadge category={n.category} />
          <a href={n.linkUrl ?? "#"} className="font-medium hover:underline">
            {n.title}
          </a>
        </div>
        {n.body ? (
          <Markdown className="text-muted-foreground">{n.body}</Markdown>
        ) : null}
      </div>

      {/* Actions (right aligned) */}
      <div className="flex shrink-0 items-center gap-1">
        {!n.readAt && (
          <Button
            variant="outline"
            size="sm"
            onClick={onMarkRead}
            className="px-2"
          >
            {t("notifications.markAsRead")}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="px-2 text-red-500"
          aria-label={t("delete")}
          title={t("delete")}
        >
          <Trash className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
