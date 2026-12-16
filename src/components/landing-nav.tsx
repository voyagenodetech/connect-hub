import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import ThemeToggle from "@/components/theme-toggle";
import MobileNav from "@/components/mobile-nav";

const Arrow = () => <span aria-hidden="true">↗</span>;

const desktopLinks = [
  ["Features", "/#features"],
  ["How it works", "/#how-it-works"],
  ["Rates", "/#rates"],
  ["Security", "/#trust"],
  ["Contact", "/contact"],
] as const;

const sheetLinks = [
  ["Features", "/#features"],
  ["Loan calculator", "/#calculator"],
  ["How it works", "/#how-it-works"],
  ["Rates", "/#rates"],
  ["Security", "/#trust"],
  ["Contact", "/contact"],
] as const;

function AuthButtons({ stacked = false }: { stacked?: boolean }) {
  const size = stacked ? "" : "button-small";
  return (
    <Suspense
      fallback={
        <span className={`button button-lime ${size}`}>Get started</span>
      }
    >
      <Show when="signed-out">
        <SignInButton forceRedirectUrl="/dashboard">
          <button className={stacked ? "button button-ghost" : "text-button"}>
            Log in
          </button>
        </SignInButton>
        <SignUpButton forceRedirectUrl="/dashboard">
          <button className={`button button-lime ${size}`}>
            Get started <Arrow />
          </button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <Link className={`button button-lime ${size}`} href="/dashboard">
          My dashboard <Arrow />
        </Link>
        {!stacked && <UserButton />}
      </Show>
    </Suspense>
  );
}

/** Dark nav used on the landing page and the contact page. */
export default function LandingNav() {
  return (
    <nav className="topbar topbar-dark wrap">
      <Link className="brand" href="/">
        <span className="brand-mark">c</span> Connect Hub
      </Link>

      <div className="top-links">
        {desktopLinks.map(([label, href]) => (
          <Link key={label} href={href}>
            {label}
          </Link>
        ))}
      </div>

      <div className="top-actions">
        <ThemeToggle />
        <div className="auth-inline">
          <AuthButtons />
        </div>
        <MobileNav>
          {sheetLinks.map(([label, href]) => (
            <Link key={label} href={href}>
              {label}
            </Link>
          ))}
          <div className="nav-sheet-actions">
            <AuthButtons stacked />
          </div>
        </MobileNav>
      </div>
    </nav>
  );
}
