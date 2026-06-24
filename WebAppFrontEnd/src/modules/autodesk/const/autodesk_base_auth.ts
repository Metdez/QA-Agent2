import { config } from "@/lib/config";

export const getAutodeskBaseAuth = () =>
  Buffer.from(
    `${config.NEXT_PUBLIC_AUTODESK_CLIENT_ID}:${config.AUTODESK_CLIENT_SECRET}`,
  ).toString("base64");
