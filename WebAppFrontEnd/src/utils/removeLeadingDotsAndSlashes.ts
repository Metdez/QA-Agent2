export const removeLeadingDotsAndSlashes = (path: string) =>
  path.replace(/^\.?\/+/, "");
