// Button that downloads a list as a CSV file, with the filters that are set.

"use client";

import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { downloadFile } from "@/services/api-client";

export function ExportButton({ path, isDisabled = false }: { path: `/${string}`; isDisabled?: boolean }) {
  const download = useMutation({ mutationFn: () => downloadFile(path), onError: (error) => toast.error(error.message) });
  return (
    <Button variant="outline" disabled={isDisabled || download.isPending} onClick={() => download.mutate()}>
      <Download aria-hidden />
      {download.isPending ? "Preparing…" : "Export CSV"}
    </Button>
  );
}
