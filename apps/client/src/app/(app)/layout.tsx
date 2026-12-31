// Frame of all signed-in pages. SessionProvider loads the person first, then AppShell draws the sidebar and top bar.

import { AppShell } from "@/components/layout/app-shell";
import { SessionProvider } from "@/providers/session-provider";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SessionProvider>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
