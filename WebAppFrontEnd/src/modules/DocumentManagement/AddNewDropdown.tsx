import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  ChevronDownIcon,
  CloudCog,
  FileUpIcon,
  FolderPlusIcon,
  FolderUpIcon,
  PlusIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";

export { NewFileDropdown };

const NewFileDropdown: React.FC<{
  orgId: string;
  projectId: string;
  path: string[];
  onFilesChosen?: (files: File[]) => void;
  onFolderChosen?: (files: File[]) => void;
  onConnectYourFilesClick?: () => void;
}> = ({
  orgId,
  projectId,
  path,
  onFilesChosen,
  onFolderChosen,
  onConnectYourFilesClick,
}) => {
  const t = useTranslations();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const pickFiles = useCallback(() => {
    if (!onFilesChosen) return;
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.onchange = (event) => {
      const files = (event.target as HTMLInputElement).files;
      if (files && files.length) onFilesChosen(Array.from(files));
    };
    input.click();
  }, [onFilesChosen]);

  const pickFolder = useCallback(() => {
    if (!onFolderChosen) return;
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
    input.onchange = (event) => {
      const files = (event.target as HTMLInputElement).files;
      if (files && files.length) onFolderChosen(Array.from(files));
    };
    input.click();
  }, [onFolderChosen]);

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="default">
            <PlusIcon className="h-4 w-4" />
            {t("fileManager.add")}
            <ChevronDownIcon className="ml-1 h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DialogTrigger asChild>
            <DropdownMenuItem className="cursor-pointer">
              <FolderPlusIcon className="h-4 w-4" />
              {t("fileManager.newFolder")}
            </DropdownMenuItem>
          </DialogTrigger>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={pickFiles} className="cursor-pointer">
            <FileUpIcon className="h-4 w-4" />
            {t("fileManager.fileUpload")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={pickFolder} className="cursor-pointer">
            <FolderUpIcon className="h-4 w-4" />
            {t("fileManager.folderUpload")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {onConnectYourFilesClick && (
            <DropdownMenuItem
              onClick={onConnectYourFilesClick}
              className="cursor-pointer"
            >
              <CloudCog className="h-4 w-4" />
              {t("fileManager.connectExternalSources")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateFolderModalContent onClose={() => setIsDialogOpen(false)} />
    </Dialog>
  );
};

const CreateFolderModalContent: React.FC<{
  onClose: () => void;
}> = ({ onClose }) => {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [folderName, setFolderName] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    router.push(`${pathname}/${folderName}`);
    onClose();
  };

  return (
    <DialogContent className="sm:max-w-[425px]">
      <DialogHeader>
        <DialogTitle>{t("fileManager.newFolder")}</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="align-center flex gap-2">
          <Input
            id="name-1"
            name="name"
            placeholder={t("fileManager.folderName")}
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
          />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t("cancel")}</Button>
          </DialogClose>
          <Button type="submit">{t("create")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
};
