export async function isDeveloperModeEnabled(): Promise<boolean> {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  return cookieStore.get("developer-mode")?.value === "true";
}
