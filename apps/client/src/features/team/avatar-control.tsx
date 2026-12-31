// Changes or removes a profile picture. The browser reduces it before the upload.

"use client";

import type { User } from "@workly/shared";
import { AVATAR_MIME_TYPES } from "@workly/shared";
import { Camera, Trash2 } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSaveAvatar } from "@/hooks/use-employees";
import { toProfilePicture } from "@/lib/pictures";

export function AvatarControl({ employee }: { employee: User }) {
  const saveAvatar = useSaveAvatar(employee.id);
  const input = useRef<HTMLInputElement>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const isBusy = isPreparing || saveAvatar.isPending;

  const onFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const file = field.files?.[0];
    if (!file) return;
    setIsPreparing(true);
    try {
      saveAvatar.mutate(await toProfilePicture(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The picture could not be prepared.");
    } finally {
      setIsPreparing(false);
      // Choosing the same file again must also count as a change.
      field.value = "";
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <input ref={input} type="file" accept={AVATAR_MIME_TYPES.join(",")} aria-label="Profile picture" className="hidden" onChange={(event) => void onFileChosen(event)} />
      <Button variant="outline" size="sm" disabled={isBusy} onClick={() => input.current?.click()}>
        <Camera aria-hidden />
        {isBusy ? "Saving…" : employee.avatarUrl ? "Change picture" : "Add picture"}
      </Button>
      {employee.avatarUrl && (
        <Button variant="ghost" size="sm" disabled={isBusy} onClick={() => saveAvatar.mutate(null)}>
          <Trash2 aria-hidden />
          Remove picture
        </Button>
      )}
    </div>
  );
}
