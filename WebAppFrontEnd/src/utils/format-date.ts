import { useFormatter, useTranslations } from "next-intl";

export function formatDate({
  dateString,
  t,
  format,
}: {
  dateString: string;
  t: ReturnType<typeof useTranslations>;
  format: ReturnType<typeof useFormatter>;
}) {
  const today = new Date();
  const yesterday = new Date();

  today.setHours(0, 0, 0, 0);
  yesterday.setHours(0, 0, 0, 0);
  yesterday.setDate(today.getDate() - 1);

  const inputDate = new Date(dateString);
  inputDate.setHours(0, 0, 0, 0);

  if (inputDate.getTime() === today.getTime()) {
    return t("date.today");
  } else if (inputDate.getTime() === yesterday.getTime()) {
    return t("date.yesterday");
  } else {
    return format.dateTime(inputDate, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }
}
