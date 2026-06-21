export { isProjectLimitReached };

function isProjectLimitReached(
  maxProjects: number | null,
  currentProjectCount: number,
): boolean {
  return maxProjects !== null && currentProjectCount >= maxProjects;
}
