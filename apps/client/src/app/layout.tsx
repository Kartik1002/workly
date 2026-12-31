// Root layout of every page: fonts, global styles and the providers that all pages need.

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProviders } from "@/providers/app-providers";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Workly", template: "%s | Workly" },
  description: "Project and team management for software companies.",
};

/** suppressHydrationWarning: next-themes sets the theme's class on <html> before React starts, so the two differ on purpose. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <AppProviders>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </AppProviders>
      </body>
    </html>
  );
}
