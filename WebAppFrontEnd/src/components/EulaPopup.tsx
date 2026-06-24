import { EulaDocument } from "@/components/EulaDocument";
import LanguageSelector from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { db, user } from "@/db";
import { authenticateUser } from "@/lib/auth";
import {
  DEMO_SESSION_EULA_ACK_COOKIE,
  isDemoAlwaysPopupEmail,
} from "@/lib/demo-popup-users";
import { SignOutButton } from "@clerk/nextjs";
import { eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export { EulaPopup };

async function acceptEula() {
  "use server";
  const { userId, user: dbUser } = await authenticateUser();
  const locale = await getLocale();

  try {
    await db
      .update(user)
      .set({
        acceptedEula: true,
        eulaAcceptedAt: new Date(),
        eulaAcceptedLocale: locale,
      })
      .where(eq(user.id, userId));

    if (isDemoAlwaysPopupEmail(dbUser.email)) {
      const cookieStore = await cookies();
      cookieStore.set(DEMO_SESSION_EULA_ACK_COOKIE, "1", {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }

    revalidatePath("/");
  } catch (error) {
    console.error("Failed to update Terms of Service acceptance", error);
    throw new Error("Failed to accept End User Terms");
  }
}

const EulaPopup = async () => {
  const t = await getTranslations("resources.eula");

  return (
    <Dialog open={true}>
      <DialogContent className="flex max-h-[80vh] min-h-0 flex-col gap-4 overflow-hidden !max-w-4xl">
        <DialogHeader className="shrink-0 space-y-2">
          <DialogTitle className="pr-10 text-xl font-semibold">
            {t("title")}
          </DialogTitle>
          <DialogDescription>{t("popupDescription")}</DialogDescription>
        </DialogHeader>

        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="sticky top-0 z-10 -mx-1 flex justify-end border-b border-border/50 bg-background px-1 pb-3">
            <LanguageSelector
              showLabel
              triggerClassName="border border-primary bg-blue-50 px-3 text-primary hover:bg-blue-100 hover:text-primary/80"
            />
          </div>
          <EulaDocument />
        </div>

        <DialogFooter className="shrink-0 flex justify-end pt-0">
          <SignOutButton>
            <Button variant="outline" className="min-w-[120px]">
              {t("decline")}
            </Button>
          </SignOutButton>
          <form action={acceptEula}>
            <Button type="submit" className="min-w-[120px]">
              {t("accept")}
            </Button>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
