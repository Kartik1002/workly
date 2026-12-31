// Frame and buttons that the forms in dialogs share.

"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface FormDialogProps {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}

/** Render it only while it is open, so every opening starts with a fresh form. */
export function FormDialog({ title, description, onClose, children }: FormDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function FormButtons({ label, isPending, isDisabled = false, onCancel }: { label: string; isPending: boolean; isDisabled?: boolean; onCancel: () => void }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      <Button type="submit" disabled={isPending || isDisabled}>{isPending ? "Saving…" : label}</Button>
    </DialogFooter>
  );
}
