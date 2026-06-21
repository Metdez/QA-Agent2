import { EulaPopup } from "@/components/EulaPopup";
import { WelcomeNewEnlayeModal } from "@/components/WelcomeNewEnlayeModal";
import { authenticateUser } from "@/lib/auth";
import {
  DEMO_SESSION_EULA_ACK_COOKIE,
  isDemoAlwaysPopupEmail,
} from "@/lib/demo-popup-users";
import { getLatestReleaseName } from "@/lib/release-register";
import { cookies } from "next/headers";

export { EulaWrapper };

const EulaWrapper: React.FC<React.PropsWithChildren> = async ({ children }) => {
  const { user, welcomeNewRelease } = await authenticateUser();
  const cookieStore = await cookies();
  const isDemo = isDemoAlwaysPopupEmail(user.email);
  const demoEulaAckThisSession =
    cookieStore.get(DEMO_SESSION_EULA_ACK_COOKIE)?.value === "1";
  const mustShowEula =
    !user.acceptedEula || (isDemo && !demoEulaAckThisSession);

  if (mustShowEula) {
    return <EulaPopup />;
  }

  return (
    <>
      <WelcomeNewEnlayeModal
        key={welcomeNewRelease ? "welcome-modal" : "welcome-off"}
        initiallyOpen={welcomeNewRelease}
        releaseName={getLatestReleaseName()}
      />
      {children}
    </>
  );
};
