"use client";

import { SessionIndexItem } from "@/components/Layout/Chat/ProjectChat";
import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
} from "date-fns";
import { useTranslations } from "next-intl";

interface LatestMessageTimeProps {
  chatIndexItem: SessionIndexItem;
}

export default function LatestMessageTime({
  chatIndexItem,
}: LatestMessageTimeProps) {
  const t = useTranslations("timeAgo");

  const date = new Date(
    chatIndexItem.latestMessageDate ?? chatIndexItem.createdAt,
  );
  const now = new Date();

  const seconds = differenceInSeconds(now, date);
  const minutes = differenceInMinutes(now, date);
  const hours = differenceInHours(now, date);
  const days = differenceInDays(now, date);

  let formatted = "";
  if (seconds < 60) formatted = t("seconds", { count: seconds });
  else if (minutes < 60) formatted = t("minutes", { count: minutes });
  else if (hours < 24) formatted = t("hours", { count: hours });
  else formatted = t("days", { count: days });

  return `${t("lastMessage")} ${formatted}`;
}
