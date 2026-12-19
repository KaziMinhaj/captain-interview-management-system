import { AuthCard } from "@/components/AuthCard";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/tokens";
import { AcceptInviteForm } from "./InviteForm";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await db.user.findFirst({
    where: { inviteTokenHash: hashToken(token), status: "INVITED", inviteExpiresAt: { gt: new Date() } },
  });
  if (!user) {
    return (
      <AuthCard title="Invitation not valid">
        <p className="text-sm text-muted-foreground">This invitation is invalid or has expired. Ask an admin for a new one.</p>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Welcome">
      <p className="mb-4 text-sm text-muted-foreground">Set a password for {user.email}.</p>
      <AcceptInviteForm token={token} name={user.name} />
    </AuthCard>
  );
}
