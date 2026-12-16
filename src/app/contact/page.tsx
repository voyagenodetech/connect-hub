import type { Metadata } from "next";
import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Contact Connect Hub",
  description: "Contact the Connect Hub team by phone or email.",
};

const contactDetails = [
  {
    icon: "☎",
    label: "Phone",
    value: "+1 (682) 324-8732",
    href: "tel:+16823248732",
    detail: "Monday–Friday, 9am–5pm ET",
  },
  {
    icon: "✉",
    label: "Email",
    value: "veraa33444@gmail.com",
    href: "mailto:veraa33444@gmail.com",
    detail: "We typically reply within one business day.",
  },
  {
    icon: "⌖",
    label: "Company location",
    value: "United States",
    detail: "Serving customers subject to local availability.",
  },
];

export default function ContactPage() {
  return (
    <main className="landing">
      <header className="hero-shell contact-hero">
        <nav className="topbar topbar-dark wrap">
          <Link className="brand" href="/">
            <span className="brand-mark">c</span> Connect Hub
          </Link>
          <div className="top-links">
            <Link href="/#features">Features</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/#rates">Rates</Link>
            <Link href="/#trust">Security</Link>
            <Link href="/contact" aria-current="page">
              Contact
            </Link>
          </div>
          <div className="top-actions">
            <ThemeToggle />
            <Link className="button button-lime button-small" href="/">
              Back to home
            </Link>
          </div>
        </nav>

        <div className="contact-intro">
          <div className="eyebrow">
            <span className="live-dot" /> We’re here to help
          </div>
          <h1>Contact our team</h1>
          <p>
            Have a question about your account or an application? Reach out and
            we’ll point you in the right direction.
          </p>
        </div>
      </header>

      <section className="wrap contact-section">
        <div className="contact-grid">
          {contactDetails.map((detail) => (
            <article className="contact-card" key={detail.label}>
              <span className="contact-icon" aria-hidden="true">
                {detail.icon}
              </span>
              <span className="contact-label">{detail.label}</span>
              {detail.href ? (
                <a className="contact-value" href={detail.href}>
                  {detail.value}
                </a>
              ) : (
                <strong className="contact-value">{detail.value}</strong>
              )}
              <p>{detail.detail}</p>
            </article>
          ))}
        </div>
        <Link className="contact-back" href="/">
          ← Return to Connect Hub
        </Link>
      </section>

      <footer className="footer">
        <div className="wrap footer-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">c</span> Connect Hub
          </Link>
          <span>© 2026 Connect Hub Financial. A concept platform.</span>
          <div>
            <Link href="/#trust">Privacy</Link>
            <Link href="/#trust">Terms</Link>
            <Link href="/contact">Contact</Link>
          </div>
        </div>
        <div className="wrap footnote">
          Connect Hub is a demonstration experience. Loan availability, rates,
          and crypto collateral terms are subject to review, regional rules, and
          final underwriting. Digital assets carry risk.
        </div>
      </footer>
    </main>
  );
}
