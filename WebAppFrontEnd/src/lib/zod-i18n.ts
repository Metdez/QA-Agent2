import { getTranslations } from "next-intl/server";

export function createZodI18n(translations: (key: string) => string) {
  return {
    // this part maps zod messages to i18n translations
    required: (field?: string) =>
      field
        ? translations(`required.${field}`)
        : translations("required.default"),
    invalid_type_error: (field?: string) =>
      field
        ? translations(`invalidType.${field}`)
        : translations("invalidType.default"),
    min: (field: string, min: number) =>
      translations(`min.${field}`).replace("{min}", min.toString()),
    max: (field: string, max: number) =>
      translations(`max.${field}`).replace("{max}", max.toString()),
    minNumber: (field: string, min: number) =>
      translations(`minNumber.${field}`).replace("{min}", min.toString()),
    custom: (key: string) => translations(`custom.${key}`),
  };
}

// servers side function to get the map
export async function getZodI18nServer(locale?: string) {
  // fetches translations from the validation namespace
  const t = locale
    ? await getTranslations({ locale, namespace: "validation" })
    : await getTranslations("validation");

  return createZodI18n((key: string) => {
    try {
      return t.raw(key) || key;
    } catch {
      // fallback to key if there are no translations
      return key;
    }
  });
}

// clients side function to get the zod map
export function useZodI18n(t: (key: string) => string) {
  return createZodI18n(t);
}
