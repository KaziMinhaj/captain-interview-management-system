import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { getSession } from "@/lib/session";
import { verifyLogin2fa } from "../actions";
import { CodeForm } from "./CodeForm";

export default async function TwoFactorPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.mfaPending) redirect("/");
  return (
    <AuthCard title="Two-factor authentication">
      <p className="mb-4 text-sm text-slate-600">Enter the code from your authenticator app.</p>
      <CodeForm action={verifyLogin2fa} submitLabel="Verify" />
    </AuthCard>
  );
}
