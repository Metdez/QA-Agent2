import { authenticateUser } from "@/lib/auth";
import { getProjectMicrosoftFiles } from "@/modules/microsoft/document/getProjectMicrosoftFiles";
import { getMicrosoftToken } from "@/modules/microsoft/tokens/getMicrosoftToken";
import type { SharepointLookupFile } from "@/modules/microsoft/types";
import {
  JSONed,
  UnauthorizedError,
  withErrorHandler,
} from "@/utils/api-errors";
import { parseUserInput } from "@/utils/validation";
import { NextResponse } from "next/server";
import { paramsSchema } from "../../paramsSchema";

export type SyncFilesResponse = {
  files: JSONed<SharepointLookupFile>[];
};

export const GET = withErrorHandler<SyncFilesResponse>(
  async (request, context) => {
    const { userId } = await authenticateUser();

    const token = await getMicrosoftToken(userId);
    if (!token) {
      throw new UnauthorizedError("No microsoft session");
    }

    const { projectId } = parseUserInput(paramsSchema, await context.params);

    const files: SharepointLookupFile[] = await getProjectMicrosoftFiles(
      token,
      projectId,
    );

    // The frontend doesn't need the download URL, so we remove it.
    const filesWithoutDownloadUrl: SharepointLookupFile[] = files.map(
      (file) => ({
        ...file,
        downloadUrl: "",
      }),
    );

    return NextResponse.json({ files: filesWithoutDownloadUrl });
  },
);
