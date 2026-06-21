/** this is fragile code that relies on the fact that all pages are in /[org]/[project]/ */
export function getProjectToolFromPath(
  org: string,
  project: string | undefined,
  path: string,
) {
  const pathParts = path.slice(1).split("/");
  if (
    decodeURIComponent(pathParts[0]) === org &&
    decodeURIComponent(pathParts[1]) === project
  ) {
    return pathParts[2] ? decodeURIComponent(pathParts[2]) : "";
  }
  return undefined;
}
