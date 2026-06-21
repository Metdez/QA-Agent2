"use client";

import { rbsCategory, type RbsCategory } from "@/db/schema";
import { useTranslations } from "next-intl";

export { useRbsCategoryOptions };
export type { RbsCategoryOption };

type RbsCategoryOption = {
  key: RbsCategory;
  name: string;
};

const useRbsCategoryOptions = (): RbsCategoryOption[] => {
  const t = useTranslations("rbsCategories");
  return rbsCategory.enumValues.map((key) => ({ key, name: t(key) }));
};
