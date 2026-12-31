// Route /trash: deleted tasks.

import type { Metadata } from "next";

import { RequirePermission } from "@/components/shared/require-permission";
import { TrashView } from "@/features/trash/trash-view";

export const metadata: Metadata = { title: "Trash" };

export default function Page() {
  return (
    <RequirePermission permission="task:delete">
      <TrashView />
    </RequirePermission>
  );
}
