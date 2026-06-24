import { db, user } from "@/db";
import { authenticateUser } from "@/lib/auth";
import { isInternalUserEmail } from "@/lib/internalUser";
import { eq } from "drizzle-orm";
import ClientPostHogProvider, {
  type PostHogUserData,
} from "./ClientPostHogProvider";

interface PostHogProviderProps {
  children: React.ReactNode;
}

/**
 * Conditionally includes the PostHog client bundle.
 * If disabled or key is missing, renders children only (no SDK sent to browser).
 */
export default async function PostHogProvider({
  children,
}: PostHogProviderProps) {
  const { userId } = await authenticateUser();

  const [row] = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) throw new Error("User not found");

  const enabled = !isInternalUserEmail(row.email);

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!enabled || !key) {
    return <>{children}</>;
  }

  const userData: PostHogUserData = {
    id: row.id,
    email: row.email,
  };

  return (
    <ClientPostHogProvider postHogKey={key} userData={userData}>
      {children}
    </ClientPostHogProvider>
  );
}
