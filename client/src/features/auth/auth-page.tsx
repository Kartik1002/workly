// Frame of every page outside the app: logo, title, a card and a line below it.

import Image from "next/image";
import type { ReactNode } from "react";

import logoMark from "@/app/icon.svg";

export function AuthPage({ title, footer, children }: { title: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src={logoMark} alt="" width={44} height={44} priority />
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </div>
        <div className="rounded-xl border bg-card p-5 shadow-xs">{children}</div>
        {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
      </div>
    </main>
  );
}
