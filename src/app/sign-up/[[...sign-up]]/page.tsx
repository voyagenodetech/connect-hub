import { SignUp } from "@clerk/nextjs";
import { AuthShell, authAppearance } from "@/components/auth-shell";

export default function Page() {
  return (
    <AuthShell
      title="Your plans, moving forward."
      intro="Create your account to explore a loan backed by your digital assets. No need to sell what you believe in."
    >
      <SignUp appearance={authAppearance} forceRedirectUrl="/dashboard" />
    </AuthShell>
  );
}
