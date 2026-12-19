import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { getSession } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const session = await getSession();
  if (session && !session.mfaPending) redirect("/");
  if (session?.mfaPending) redirect("/login/2fa");
  return (
    <AuthCard title="Sign in">
      <LoginForm />
    </AuthCard>
  );
}
