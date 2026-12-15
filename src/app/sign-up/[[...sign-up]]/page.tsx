import { SignUp } from "@clerk/nextjs";
export default function Page() {
  return (
    <main className="auth-page">
      <a className="brand" href="/">
        <span className="brand-mark">v</span> vaultline
      </a>
      <SignUp />
    </main>
  );
}
