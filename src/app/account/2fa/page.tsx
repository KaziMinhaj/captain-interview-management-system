import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { btnCls } from "@/components/ui";
import { getSession } from "@/lib/session";
import { qrDataUrl, totpUri } from "@/lib/totp";
import { CodeForm } from "@/app/login/2fa/CodeForm";
import { enableTotp, startTotp } from "./actions";

export default async function Setup2faPage() {
  const session = await getSession();
  if (!session || session.mfaPending) redirect("/login");
  const { user } = session;
  if (user.totpEnabled) redirect("/");

  if (!user.totpSecret) {
    return (
      <AuthCard title="Set up two-factor authentication">
        <p className="mb-4 text-sm text-slate-600">
          {user.role === "ADMIN"
            ? "Admins must use two-factor authentication before continuing."
            : "Add a second step to your sign-in with an authenticator app."}
        </p>
        <form action={startTotp}>
          <button className={`${btnCls} w-full`}>Start setup</button>
        </form>
      </AuthCard>
    );
  }

  const uri = totpUri(user.totpSecret, user.email);
  return (
    <AuthCard title="Scan the QR code">
      <p className="mb-3 text-sm text-slate-600">
        Scan with Google Authenticator, Microsoft Authenticator or similar, then enter the code.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={await qrDataUrl(uri)} alt="QR code for your authenticator app" width={220} height={220} className="mx-auto mb-3" />
      <p className="mb-4 break-all text-center text-xs text-slate-500">Or enter this key: {user.totpSecret}</p>
      <CodeForm action={enableTotp} submitLabel="Turn on 2FA" />
    </AuthCard>
  );
}
