import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/theme-toggle";

/** Pass this to <SignIn appearance={authAppearance} /> and <SignUp ... /> */
export const authAppearance = {
  variables: {
    colorPrimary: "#6366f1",
    colorText: "#101322",
    colorTextSecondary: "#626a85",
    colorTextOnPrimaryBackground: "#ffffff",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#101322",
    borderRadius: "14px",
    fontFamily: '"Inter", system-ui, sans-serif',
  },
  elements: {
    card: {
      boxShadow: "0 30px 70px rgba(79, 70, 229, 0.14)",
      borderRadius: "28px",
      border: "none",
    },
    formButtonPrimary: {
      background: "#6366f1",
      borderRadius: "999px",
      fontWeight: 700,
      textTransform: "none",
      "&:hover, &:focus, &:active": { background: "#4f46e5" },
    },
    formFieldInput: { borderRadius: "14px" },
    socialButtonsBlockButton: { borderRadius: "14px" },
    footerActionLink: { color: "#4f46e5", fontWeight: 700 },
  },
};

export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-split">
      <aside className="auth-aside">
        {/* Header row: brand + theme toggle (visible on mobile too) */}
        <div className="auth-bar">
          <Link className="brand" href="/">
            <span className="brand-mark">c</span> Connect Hub
          </Link>
          <ThemeToggle />
        </div>

        <div className="auth-pitch">
          <h1>{title}</h1>
          <p>{intro}</p>
          <div className="auth-points">
            <span>
              <b>✓</b>Your crypto stays in your wallet
            </span>
            <span>
              <b>✓</b>Clear terms before you commit
            </span>
            <span>
              <b>✓</b>A real person when you need one
            </span>
          </div>
        </div>

        <div className="auth-card" aria-hidden="true">
          <div className="fc-label">Borrow up to</div>
          <div className="big-amount">
            $1,000,000<span>.00</span>
          </div>
          <div className="auth-card-row">
            <span>From</span>
            <span>8.9% APR</span>
          </div>
          <div className="auth-card-row">
            <span>Collateral</span>
            <span>₿ stays yours</span>
          </div>
        </div>

        <div className="auth-foot">
          © 2026 Connect Hub Financial. A concept platform.
        </div>
      </aside>

      <section className="auth-main">{children}</section>
    </main>
  );
}
