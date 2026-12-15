import type { Metadata } from "next";
import "./globals.css";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — Wedding planning`,
    template: `%s · ${APP_NAME}`,
  },
  description: `Plan your wedding, together — sign in to ${APP_NAME}.`,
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
