import { AutodeskLogo } from "@/components/icons/AutodeskLogo";
import { EnlayeLogo } from "@/components/icons/EnlayeLogo";
import { SharepointLogo } from "@/components/icons/SharepointLogo";
import { DocumentSource } from "../document/DocumentTree/types";

export { getLogo };

const getLogo = (source: DocumentSource) => {
  switch (source.kind) {
    case "AUTODESK":
      return AutodeskLogo;
    case "MICROSOFT":
      return SharepointLogo;
    case "ENLAYE":
      return EnlayeLogo;
  }
};
