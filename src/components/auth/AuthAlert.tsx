"use client";

import { useAuth } from "./AuthProvider";

export function AuthAlert({ tone = "error" }: { tone?: "error" | "success" }) {
  const { error, clearError } = useAuth();
  if (!error) return null;

  return (
    <div
      className={`flex items-start gap-2 rounded-lg p-3 text-sm ${
        tone === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
      }`}
    >
      <p className="flex-1">{error}</p>
      <button type="button" onClick={clearError} className="text-xs font-medium underline">
        dismiss
      </button>
    </div>
  );
}
