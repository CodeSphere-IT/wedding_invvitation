"use client";

import { notice } from "@/lib/ui";

import { useAuth } from "./AuthProvider";

export function AuthAlert({ tone = "error" }: { tone?: "error" | "success" }) {
  const { error, clearError } = useAuth();
  if (!error) return null;

  return (
    <div className={`flex items-start gap-2 ${tone === "error" ? notice.error : notice.success}`}>
      <p className="flex-1">{error}</p>
      <button type="button" onClick={clearError} className="text-xs font-medium underline">
        dismiss
      </button>
    </div>
  );
}
