"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { enablePush } from "@/lib/enablePush";
import { request } from "@/lib/request";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

type NotificationPreferences = {
  mutedCategories: string[];
  minSeverity: string | null;
  pushEnabled: boolean;
};

export function NotificationPreferencesForm({
  onSaved,
}: {
  onSaved?: () => void;
}) {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const [pushBusy, setPushBusy] = useState(false);
  const [deviceEnabled, setDeviceEnabled] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        if (!("serviceWorker" in navigator)) return;
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setDeviceEnabled(!!sub);
      } catch {}
    })();
  }, []);

  const ALL_CATEGORIES = [
    { value: "REVIEW_REQUIRED", label: t("notifications.reviewRequired") },
    { value: "STATUS_UPDATE", label: t("notifications.statusUpdates") },
    { value: "PLATFORM_UPDATE", label: t("notifications.platformUpdates") },
    { value: "TIPS", label: t("tools-and-tips") },
  ] as const;

  const { data } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: () =>
      request<NotificationPreferences>("/api/notifications/preferences"),
  });

  const updatePreferences = useMutation({
    mutationFn: (
      preferences: Pick<
        NotificationPreferences,
        "mutedCategories" | "minSeverity"
      >,
    ) =>
      request("/api/notifications/preferences", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(preferences),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      onSaved?.();
      window.dispatchEvent(new CustomEvent("notifications:refresh"));
    },
  });

  async function requestPushPermission() {
    if (Notification.permission === "default") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") throw new Error("blocked");
    }
    if (Notification.permission !== "granted") throw new Error("blocked");
  }

  async function enablePushDevice(setDeviceEnabled: (v: boolean) => void) {
    await enablePush(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!);
    setDeviceEnabled(true);
  }

  async function disablePushDevice(setDeviceEnabled: (v: boolean) => void) {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      const deviceId = localStorage.getItem("pushDeviceId");
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId }),
      });
      await sub?.unsubscribe();
      setDeviceEnabled(false);
    } else {
      await fetch("/api/push/subscribe", { method: "DELETE" });
      // fallback if no service worker - returns 400 - this is expected behavior
      // will be handled in the API route
    }
  }

  const togglePushMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      setPushBusy(true);
      try {
        if (enabled) {
          await requestPushPermission();
          await enablePushDevice(setDeviceEnabled);
        } else {
          await disablePushDevice(setDeviceEnabled);
        }
      } finally {
        setPushBusy(false);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const muted = new Set(data?.mutedCategories ?? []);
  const minSeverity = data?.minSeverity ?? null;

  const toggleCategory = (val: string) => {
    const next = new Set(muted);
    next.has(val) ? next.delete(val) : next.add(val);
    updatePreferences.mutate({
      mutedCategories: Array.from(next),
      minSeverity,
    });
  };

  const changeSeverity = (val: string | null) => {
    updatePreferences.mutate({
      mutedCategories: Array.from(muted),
      minSeverity: val,
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-[17px] font-semibold">
          {t("notifications.preferences")}
        </h3>
        <p className="text-muted-foreground text-sm">
          {t("notifications.choosePreferred")}
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-sm">{t("notifications.pushTitle")}</Label>
        <label className="flex items-center gap-2">
          <Checkbox
            checked={deviceEnabled}
            disabled={pushBusy}
            onCheckedChange={(checked) =>
              togglePushMutation.mutate(Boolean(checked))
            }
            className="border-gray-400"
          />
          <span>
            {deviceEnabled
              ? t("notifications.pushOn")
              : t("notifications.pushOff")}
          </span>
        </label>
        {togglePushMutation.isError && (
          <p className="text-xs text-red-600">
            {t("notifications.pushBlocked")}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label className="text-sm">{t("notifications.muteCategories")}</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ALL_CATEGORIES.map((c) => (
            <label key={c.value} className="flex items-center gap-2">
              <Checkbox
                checked={muted.has(c.value)}
                onCheckedChange={() => toggleCategory(c.value)}
                className="border-gray-400"
              />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm">{t("severity.minimum")}</Label>
        <Select
          value={minSeverity ?? "NONE"}
          onValueChange={(v) => changeSeverity(v === "NONE" ? null : v)}
        >
          <SelectTrigger className="w-[220px] border-gray-300">
            <SelectValue placeholder="Any" />
          </SelectTrigger>
          <SelectContent className="z-10000">
            <SelectItem value="NONE">{t("severity.any")}</SelectItem>
            <SelectItem value="INFO">{t("severity.info")}</SelectItem>
            <SelectItem value="WARNING">{t("severity.warning")}</SelectItem>
            <SelectItem value="URGENT">{t("severity.urgent")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
