import type { ReactNode } from "react";
import { cardCls } from "@/components/ui";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className={`${cardCls} w-full max-w-sm`}>
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
          Interview Management System
        </p>
        <h1 className="mb-4 mt-1 text-xl font-semibold text-slate-900">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}
