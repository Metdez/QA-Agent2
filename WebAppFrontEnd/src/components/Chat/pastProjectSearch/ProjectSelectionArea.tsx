import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Item, MultiselectCombobox } from "./multiselect-combobox";
import { Project } from "./types";

export { ProjectSelectionArea };

interface ProjectSelectionAreaProps {
  availableProjects: Project[];
  selectedProjects: Project[];
  setSelectedProjects: (project: Project[]) => void;
  selectAllProjects: () => void;
}

const projectToItem = (project: Project): Item => ({
  value: project,
  label: project,
});
const itemToProject = (item: Item): Project => item.value as Project;

function ProjectSelectionArea({
  availableProjects,
  selectedProjects,
  setSelectedProjects,
  selectAllProjects,
}: ProjectSelectionAreaProps) {
  const t = useTranslations();

  const availableItems: Item[] = useMemo(
    () => availableProjects.map(projectToItem),
    [availableProjects],
  );

  const selected = useMemo(
    () => selectedProjects.map(projectToItem),
    [selectedProjects],
  );

  const setSelected = (items: Item[]) =>
    setSelectedProjects(items.map(itemToProject));

  return (
    <div className="relative flex flex-col items-center justify-between gap-4 border-b bg-gray-100 p-4 shadow-xs md:flex-row md:gap-0 dark:border-[#404040] dark:bg-[#363636]">
      <div className="flex flex-col items-center md:flex-1 md:flex-row">
        <p className="mr-4 font-semibold text-gray-700 dark:text-gray-200">
          {t("selectProjects")}:
        </p>
        <MultiselectCombobox
          data={availableItems}
          name={t("selectProjects")}
          placeholder={t("selectProjects")}
          selected={selected}
          setSelected={setSelected}
        />
      </div>
      <button
        onClick={selectAllProjects}
        className="rounded-sm bg-green-600 px-4 py-2 text-white transition-colors hover:bg-green-700 md:ml-4"
      >
        {t("selectAllProjects")}
      </button>
    </div>
  );
}
