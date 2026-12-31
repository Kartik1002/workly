// Shown while a page of the app is loading.

import { Panel } from "@/components/shared/page";
import { LoadingRows } from "@/components/shared/states";

export default function Loading() {
  return (
    <Panel>
      <LoadingRows rows={8} />
    </Panel>
  );
}
