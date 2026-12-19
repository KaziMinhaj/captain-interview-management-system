import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { getSession } from "@/lib/session";
import { PasswordForm } from "./PasswordForm";

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const forced = session.user.mustChangePassword;
  return (
    <AuthCard title="Change password">
      {forced && (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You must choose a new password before continuing.
        </p>
      )}
      <PasswordForm />
      {!forced && (
        <p className="mt-4 text-center text-sm">
          <Link href="/" className="text-indigo-700 underline">Back to the app</Link>
        </p>
      )}
    </AuthCard>
  );
}
