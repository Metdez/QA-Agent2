interface Subtype {
  id: string;
  title: string;
  isActive: boolean;
}

interface IssueType {
  id: string;
  title: string;
  isActive: boolean;
  subtypes: Subtype[];
}

interface RootCause {
  id: string;
  title: string;
  isActive: boolean;
}

interface RootCauseCategory {
  id: string;
  title: string;
  isActive: boolean;
  rootCauses: RootCause[];
}

interface AccInputs {
  issueTypes: IssueType[];
  rootCauseCategories: RootCauseCategory[];
}

type DropdownOptionsGroup = {
  label: string;
  options: {
    value: string;
    label: string;
  }[];
};

// Initialize ACC Data
function initAccInputs(accInputs: AccInputs) {
  const issueTypeIdToLabelMap = new Map<string, string>(
    accInputs.issueTypes.flatMap((issueType) =>
      issueType.subtypes.map((subtype) => [
        subtype.id,
        `${issueType.title} > ${subtype.title}`,
      ]),
    ),
  );

  const rootCauseIdToLabelMap = new Map<string, string>(
    accInputs.rootCauseCategories.flatMap((category) =>
      category.rootCauses.map((rootCause) => [
        rootCause.id,
        `${category.title} > ${rootCause.title}`,
      ]),
    ),
  );

  const issueTypeGroups: DropdownOptionsGroup[] = accInputs.issueTypes
    .filter((issueType) => issueType.isActive)
    .map((issueType) => ({
      label: issueType.title,
      options: issueType.subtypes
        .filter((subtype) => subtype.isActive)
        .map((subtype) => ({
          value: subtype.id,
          label: subtype.title,
        })),
    }));

  const rootCauseGroups: DropdownOptionsGroup[] = accInputs.rootCauseCategories
    .filter((category) => category.isActive)
    .map((category) => ({
      label: category.title,
      options: category.rootCauses
        .filter((rootCause) => rootCause.isActive)
        .map((rootCause) => ({
          value: rootCause.id,
          label: rootCause.title,
        })),
    }));

  return {
    issueTypeIdToLabelMap,
    rootCauseIdToLabelMap,
    issueTypeGroups,
    rootCauseGroups,
  };
}

export { initAccInputs };
export type { AccInputs, IssueType, RootCause, RootCauseCategory, Subtype };
