import { SignIn } from "@clerk/nextjs";
import { AuthShell, authAppearance } from "@/components/auth-shell";

export default function Page() {
  return (
    <AuthShell
      title="Welcome back."
      intro="Pick up where you left off. Track your applications, review your terms, and manage withdrawals in one place."
    >
      <SignIn appearance={authAppearance} forceRedirectUrl="/dashboard" />
    </AuthShell>
  );
}
