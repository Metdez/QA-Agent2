/**
 * Joins an optional destination folder path with a file path.
 * Used when importing external files into a chosen Enlaye folder.
 */
export const joinDestinationAndPath = (
  destinationPath: string | undefined,
  filePath: string,
): string => {
  const cleanedDestination = destinationPath
    ? destinationPath.replace(/^\/+|\/+$/g, "")
    : "";
  const cleanedFilePath = filePath.replace(/^\/+/, "");

  if (!cleanedDestination) return cleanedFilePath;
  if (!cleanedFilePath) return cleanedDestination;

  return `${cleanedDestination}/${cleanedFilePath}`;
};
