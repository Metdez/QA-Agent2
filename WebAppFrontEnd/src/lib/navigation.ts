export {
  buildFieldAppUrl,
  buildProjectUrl,
  getOrgAndProjectFromParams,
  getOrgFromParams,
  getProjectFromParams,
};

/** @deprecated */
const getOrgFromParams = (params: { org?: string }) => {
  if (!params.org) throw new Error("Organization needs to be set.");
  return decodeURIComponent(params.org);
};

/** @deprecated */
const getProjectFromParams = (params: { project?: string }) => {
  if (!params.project) throw new Error("Project needs to be set.");
  return decodeURIComponent(params.project);
};

/** @deprecated */
function getOrgAndProjectFromParams(params: {
  org?: string;
  project?: string;
}) {
  const org = getOrgFromParams(params);
  const project = getProjectFromParams(params);
  return { org, project };
}

function buildProjectUrl({
  orgId,
  projectId,
  path = "",
}: {
  orgId: string;
  projectId: string;
  path?: string;
}) {
  return orgId && projectId
    ? `/${encodeURIComponent(orgId)}/${encodeURIComponent(projectId)}${path}`
    : "";
}

export function buildOrgUrl(org: string, path: string = "") {
  return `/${encodeURIComponent(org)}${path}`;
}

const buildFieldAppUrl = (...args: Parameters<typeof buildProjectUrl>) =>
  `/FieldApps/${buildProjectUrl(...args)}`;
