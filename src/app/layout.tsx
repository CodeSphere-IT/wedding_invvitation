import type { Metadata } from "next";
import "./globals.css";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — Sign in`,
    template: `%s · ${APP_NAME}`,
  },
  description: `Sign in to your ${APP_NAME} dashboard.`,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
