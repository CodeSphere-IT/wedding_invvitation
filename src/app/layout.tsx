import type { Metadata } from "next";
import "./globals.css";

import { AuthProvider } from "@/components/firebase/AuthProvider";

export const metadata: Metadata = {
  title: "Wedding Invitation",
  description: "A beautifully crafted digital wedding invitation.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
