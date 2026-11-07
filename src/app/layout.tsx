import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { AuthProvider } from "@/components/providers/auth-provider";
import { DataProvider } from "@/components/providers/data-provider";
import { SettingsProvider } from "@/components/providers/settings-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Earnings Tracker", template: "%s · Earnings Tracker" },
  description: "Personal project, payment and earnings tracker.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <TooltipProvider>
          <AuthProvider>
            <SettingsProvider>
              <DataProvider>
                <AppShell>{children}</AppShell>
              </DataProvider>
            </SettingsProvider>
          </AuthProvider>
        </TooltipProvider>
        {/* Offset keeps toasts clear of the sticky save bar on forms. */}
        <Toaster
          theme="light"
          position="bottom-right"
          offset={{ bottom: 84, right: 24 }}
          mobileOffset={{ bottom: 80 }}
        />
      </body>
    </html>
  );
}
