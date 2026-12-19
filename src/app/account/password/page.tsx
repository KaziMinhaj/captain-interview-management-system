import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LinkButton } from "@/components/LinkButton";
import { getSession } from "@/lib/session";
import { PasswordForm } from "./PasswordForm";

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const forced = session.user.mustChangePassword;
  return (
    <AuthCard title="Change password">
      {forced && (
        <Alert className="mb-4 border-amber-200 bg-amber-50 text-amber-900">
          <AlertDescription className="text-inherit">You must choose a new password before continuing.</AlertDescription>
        </Alert>
      )}
      <PasswordForm />
      {!forced && (
        <div className="mt-4 text-center">
          <LinkButton href="/" variant="link">Back to the app</LinkButton>
        </div>
      )}
    </AuthCard>
  );
}
