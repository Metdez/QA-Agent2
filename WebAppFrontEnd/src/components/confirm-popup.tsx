"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ConfirmPopupProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  note?: string;
  confirmLabel: string;
  confirmingLabel?: string;
  cancelLabel: string;
  onCancel?: () => void;
  onConfirm: () => void;
  isPending?: boolean;
  /** Confirm button variant. Default "destructive" */
  confirmVariant?: React.ComponentProps<typeof Button>["variant"];
};

export const ConfirmPopup: React.FC<ConfirmPopupProps> = ({
  open,
  onOpenChange,
  title,
  description,
  note,
  confirmLabel,
  confirmingLabel,
  cancelLabel,
  onCancel,
  onConfirm,
  isPending = false,
  confirmVariant = "destructive",
}) => {
  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    } else {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-sm rounded-md bg-white dark:bg-slate-900"
      >
        <DialogHeader className="items-center text-center">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {note && (
          <p className="text-center text-sm italic text-slate-500 dark:text-slate-400">
            {note}
          </p>
        )}
        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button variant="outline" onClick={handleCancel} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending && confirmingLabel !== undefined
              ? confirmingLabel
              : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
