import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { getPrisma, type NewsRecord } from "@/lib/db";
import ThemeToggle from "@/components/theme-toggle";
import { PriceTicker } from "@/components/price-ticker";
import LoanCalculator from "@/components/loan-calculator";

const Arrow = () => <span aria-hidden="true">↗</span>;

export default async function Home() {
  let updates: NewsRecord[] = [];
  try {
    const posts = await getPrisma().newsPost.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    });
    updates = posts.map((post) => ({
      id: post.id.toString(),
      title: post.title,
      body: post.body,
      created_at: post.createdAt.toISOString(),
    }));
  } catch {
    /* Preview mode before database setup. */
  }
  return (
    <main className="landing">
      {/* ───────── Hero ───────── */}
      <header className="hero-shell">
        <nav className="topbar topbar-dark wrap">
          <Link className="brand" href="/">
            <span className="brand-mark">c</span> Connect Hub
          </Link>
          <div className="top-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#rates">Rates</a>
            <a href="#trust">Security</a>
            <Link href="/contact">Contact</Link>
          </div>
          <div className="top-actions">
            <ThemeToggle />
            <Suspense
              fallback={
                <span className="button button-lime button-small">
                  Get started
                </span>
              }
            >
              <Show when="signed-out">
                <SignInButton>
                  <button className="text-button">Log in</button>
                </SignInButton>
                <SignUpButton>
                  <button className="button button-lime button-small">
                    Get started <Arrow />
                  </button>
                </SignUpButton>
              </Show>
              <Show when="signed-in">
                <Link
                  className="button button-lime button-small"
                  href="/dashboard"
                >
                  My dashboard <Arrow />
                </Link>
                <UserButton />
              </Show>
            </Suspense>
          </div>
        </nav>

        <section className="hero wrap">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="live-dot" /> A clearer way to borrow
            </div>
            <h1>Your crypto stays yours. Your plans move forward.</h1>
            <p className="hero-lede">
              Get a loan backed by your digital assets. No need to sell what you
              believe in. Clear terms, thoughtful support, and funds sent
              straight to your wallet.
            </p>
            <div className="hero-actions">
              <Suspense
                fallback={
                  <span className="button button-lime">
                    Explore your options ↗
                  </span>
                }
              >
                <Show when="signed-out">
                  <SignUpButton>
                    <button className="button button-lime">
                      Explore your options <Arrow />
                    </button>
                  </SignUpButton>
                </Show>
                <Show when="signed-in">
                  <Link className="button button-lime" href="/dashboard">
                    Explore your options <Arrow />
                  </Link>
                </Show>
              </Suspense>
              <a className="quiet-link" href="#how-it-works">
                How it works <span>↓</span>
              </a>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack">
                <i>J</i>
                <i>M</i>
                <i>A</i>
              </div>
              <span>
                <b>Built around trust</b>
                <br />
                Clear terms from day one
              </span>
              <span className="proof-divider" />
              <span className="proof-lock">
                ◈ &nbsp; Non-custodial collateral
              </span>
            </div>
          </div>

          {/* Phone + floating cards */}
          <div className="stage" aria-hidden="true">
            <div className="stage-glow" />

            <div className="float-card fc-1">
              <span className="fc-glyph">₿</span>
              <div>
                <div className="fc-big">Stays in your wallet</div>
                <div className="fc-label">Your keys. Your control.</div>
              </div>
            </div>
            <div className="float-card fc-2">
              <span className="fc-glyph">%</span>
              <div>
                <div className="fc-big">8.9%</div>
                <div className="fc-label">APR, from</div>
              </div>
            </div>

            <div className="phone">
              <div className="phone-notch" />
              <div className="phone-screen">
                <div className="ph-top">
                  <span className="ph-brand">
                    <span className="brand-mark">c</span> Connect Hub
                  </span>
                  <span className="ph-avatar">J</span>
                </div>
                <div className="ph-balance">
                  <div className="ph-balance-head">
                    <span>Your loan snapshot</span>
                    <span className="mini-pill">BTC · USD</span>
                  </div>
                  <div className="ph-balance-label">Borrow up to</div>
                  <div className="big-amount">
                    $24,000<span>.00</span>
                  </div>
                </div>
                <div className="ph-actions">
                  <span>
                    <i>＋</i>Apply
                  </span>
                  <span>
                    <i>◉</i>Verify
                  </span>
                  <span>
                    <i>↗</i>Track
                  </span>
                  <span>
                    <i>⇧</i>Withdraw
                  </span>
                </div>
                <div className="ph-card">
                  <div className="rate-row">
                    <span>From</span>
                    <b>
                      8.9% <small>APR</small>
                    </b>
                  </div>
                  <div className="rate-row">
                    <span>Funds in</span>
                    <b>As soon as approved</b>
                  </div>
                </div>
                <div className="collateral">
                  <div className="coin">₿</div>
                  <div>
                    <b>Bitcoin stays in your wallet</b>
                    <span>Your keys. Your control.</span>
                  </div>
                  <span className="check">✓</span>
                </div>
                <div className="chart-bars">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <i key={i} />
                  ))}
                </div>
                <div className="chart-caption">
                  <span>Your assets, still yours</span>
                </div>
              </div>
            </div>

            <div className="float-card fc-3">
              <span className="fc-glyph">$</span>
              <div>
                <div className="fc-big">$500 – $100,000</div>
                <div className="fc-label">Flexible loan amounts</div>
              </div>
            </div>
            <div className="float-card fc-4">
              <span className="fc-glyph">◷</span>
              <div>
                <div className="fc-big">3 – 24 months</div>
                <div className="fc-label">Repayment terms</div>
              </div>
            </div>
          </div>
        </section>

        <PriceTicker />
      </header>

      {/* ───────── Trust strip ───────── */}
      <section className="trust-strip">
        <div className="wrap trust-inner">
          <span>Built for people who think long term</span>
          <div>
            <b>◎</b> Security first
          </div>
          <div>
            <b>◷</b> Clear repayment
          </div>
          <div>
            <b>◇</b> No hidden fees
          </div>
          <div>
            <b>⌁</b> Human support
          </div>
        </div>
      </section>

      {/* ───────── Core features (CSS-only tabs) ───────── */}
      <section className="features wrap" id="features">
        <div className="center-heading">
          <h2>Core features that power your plans</h2>
          <p>
            Stay in control with tools that are clear, secure, and built around
            how you actually borrow.
          </p>
        </div>

        <div className="ftabs">
          <input type="radio" name="ftab" id="ft1" defaultChecked />
          <input type="radio" name="ftab" id="ft2" />
          <input type="radio" name="ftab" id="ft3" />
          <input type="radio" name="ftab" id="ft4" />

          <div className="ftab-list" role="tablist">
            <label htmlFor="ft1">Security first</label>
            <label htmlFor="ft2">Clear repayment</label>
            <label htmlFor="ft3">No hidden fees</label>
            <label htmlFor="ft4">Human support</label>
          </div>

          <div className="ftab-panels">
            {/* 1 */}
            <div className="ftab-panel fp1">
              <div className="fp-copy">
                <div className="fp-kicker">Non-custodial collateral</div>
                <h3>A loan that doesn’t ask you to sell.</h3>
                <p>
                  Your collateral details stay with you. Identity checks protect
                  everyone, and we will never ask for your wallet recovery
                  phrase.
                </p>
                <Link className="button button-dark" href="/dashboard">
                  Explore your options <Arrow />
                </Link>
              </div>
              <div className="fp-visual v-lime">
                <div className="mock">
                  <div className="mock-head">Collateral</div>
                  <div className="collateral">
                    <div className="coin">₿</div>
                    <div>
                      <b>Bitcoin stays in your wallet</b>
                      <span>Your keys. Your control.</span>
                    </div>
                    <span className="check">✓</span>
                  </div>
                  <div className="mock-row">
                    <span>Recovery phrase</span>
                    <b>Never requested</b>
                  </div>
                  <div className="mock-row">
                    <span>Identity review</span>
                    <b>Protects everyone</b>
                  </div>
                </div>
              </div>
            </div>
            {/* 2 */}
            <div className="ftab-panel fp2">
              <div className="fp-copy">
                <div className="fp-kicker">Repayment you can plan around</div>
                <h3>Choose a term that feels right.</h3>
                <p>
                  Pick an amount and a repayment term from 3 to 24 months. Final
                  terms are shown before you commit, and you can track every
                  step from your dashboard.
                </p>
                <Link className="button button-dark" href="/dashboard">
                  See your options <Arrow />
                </Link>
              </div>
              <div className="fp-visual v-mint">
                <div className="mock">
                  <div className="mock-head">Repayment</div>
                  <div className="mock-row">
                    <span>Terms</span>
                    <b>3 – 24 months</b>
                  </div>
                  <div className="mock-row">
                    <span>Early repayment</span>
                    <b>Always fee-free</b>
                  </div>
                  <div className="progress-line">
                    <i />
                  </div>
                  <div className="progress-label">
                    <span>Application</span>
                    <span>Repaid</span>
                  </div>
                </div>
              </div>
            </div>
            {/* 3 */}
            <div className="ftab-panel fp3">
              <div className="fp-copy">
                <div className="fp-kicker">Straightforward from the start</div>
                <h3>Know the numbers. Keep your options.</h3>
                <p>
                  Your rate depends on your loan amount, term, and collateral.
                  We show you the full picture before you decide.
                </p>
                <a className="button button-dark" href="#rates">
                  See the rates <span aria-hidden="true">↓</span>
                </a>
              </div>
              <div className="fp-visual v-blue">
                <div className="mock">
                  <div className="mock-head">Your offer</div>
                  <div className="mock-row">
                    <span>Loan amounts</span>
                    <b>$500 – $100,000</b>
                  </div>
                  <div className="mock-row">
                    <span>Rates from</span>
                    <b>8.9% APR</b>
                  </div>
                  <div className="mock-row">
                    <span>Hidden fees</span>
                    <b>None</b>
                  </div>
                </div>
              </div>
            </div>
            {/* 4 */}
            <div className="ftab-panel fp4">
              <div className="fp-copy">
                <div className="fp-kicker">Support that answers</div>
                <h3>A real person when you need one.</h3>
                <p>
                  We believe financial tools should feel understandable. Track
                  every step in one place, and always know how to reach us.
                </p>
                <Link className="button button-dark" href="/contact">
                  Contact us <Arrow />
                </Link>
              </div>
              <div className="fp-visual v-yellow">
                <div className="mock">
                  <div className="mock-head">Support</div>
                  <div className="bubble bubble-in">
                    Hi, I have a question about my application.
                  </div>
                  <div className="bubble bubble-out">
                    Of course. Here’s where you stand and what comes next.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <LoanCalculator />

      {/* ───────── How it works ───────── */}
      <section className="how-section wrap" id="how-it-works">
        <div className="section-heading">
          <div>
            <div className="section-kicker">Simple by design</div>
            <h2>A little liquidity. A lot more breathing room.</h2>
          </div>
          <p>
            From your first application to your final repayment, you’ll know
            where you stand and what comes next.
          </p>
        </div>
        <div className="steps-grid">
          <article className="s-lime">
            <span className="step-no">01</span>
            <div className="step-icon">⌕</div>
            <h3>Find your fit</h3>
            <p>Choose an amount and repayment term that feels right for you.</p>
            <span className="step-foot">No credit check to explore</span>
          </article>
          <article className="s-mint">
            <span className="step-no">02</span>
            <div className="step-icon">◈</div>
            <h3>Apply with confidence</h3>
            <p>
              Complete an identity review, share your collateral details, and
              choose a receiving wallet.
            </p>
            <span className="step-foot">Your info stays protected</span>
          </article>
          <article className="s-blue">
            <span className="step-no">03</span>
            <div className="step-icon">↗</div>
            <h3>Move at your pace</h3>
            <p>
              Track your application and next steps from your dashboard. Final
              terms are shown before you commit.
            </p>
            <span className="step-foot">Clear repayment details</span>
          </article>
        </div>
      </section>

      {/* ───────── Rates ───────── */}
      <section className="rates-section" id="rates">
        <div className="wrap rates-inner">
          <div>
            <div className="section-kicker">Straightforward from the start</div>
            <h2>Know the numbers. Keep your options.</h2>
            <p>
              Your rate depends on your loan amount, term, and collateral. We’ll
              show you the full picture before you decide.
            </p>
            <Link className="button button-lime" href="/dashboard">
              See your options <Arrow />
            </Link>
          </div>
          <div className="rate-table">
            <div>
              <span>Flexible loan amounts</span>
              <b>$100,000</b>
            </div>
            <div>
              <span>Rates from</span>
              <b>8.9% APR</b>
            </div>
            <div>
              <span>Repayment terms</span>
              <b>3 — 24 months</b>
            </div>
            <div>
              <span>Early repayment</span>
              <b>Always fee-free</b>
            </div>
            <small>
              Illustrative rates only. Final terms depend on eligibility and
              collateral value.
            </small>
          </div>
        </div>
      </section>

      {/* ───────── FAQ ───────── */}
      <section className="faq wrap" id="faq">
        <div className="center-heading">
          <h2>Questions, answered</h2>
          <p>The short version of how Connect Hub works.</p>
        </div>
        <div className="faq-list">
          <details>
            <summary>Do I have to sell my crypto to get a loan?</summary>
            <p>
              No. Your loan is backed by your digital assets, and collateral
              stays non-custodial, so you keep what you believe in while you
              borrow.
            </p>
          </details>
          <details>
            <summary>What do I need to apply?</summary>
            <p>
              An identity review, your collateral details, and a wallet you
              control to receive funds. You can follow every step from your
              dashboard.
            </p>
          </details>
          <details>
            <summary>Will you ever ask for my recovery phrase?</summary>
            <p>
              Never. Your recovery phrase is the key to your wallet. Keep it
              private, and treat any request for it as a scam.
            </p>
          </details>
          <details>
            <summary>How much can I borrow, and for how long?</summary>
            <p>
              From $500 to $100,000, over 3 to 24 months, with rates starting at
              8.9% APR. These are illustrative. Final terms depend on
              eligibility and collateral value, and you see them before you
              commit.
            </p>
          </details>
          <details>
            <summary>Is there a fee for repaying early?</summary>
            <p>No. Early repayment is always fee-free.</p>
          </details>
          <details>
            <summary>Can I talk to a person?</summary>
            <p>
              Yes. <Link href="/contact">Contact our team</Link> and we will
              point you in the right direction.
            </p>
          </details>
        </div>
      </section>

      {/* ───────── Trust ───────── */}
      <section className="trust-wrap wrap" id="trust">
        <div className="trust-section">
          <div className="trust-stamp">
            c<span>Connect Hub</span>
          </div>
          <div>
            <div className="section-kicker">Your trust is the whole point</div>
            <h2>Built for clarity. Designed with care.</h2>
            <p>
              We believe financial tools should feel understandable. You’ll see
              your terms before you commit, track every step in one place, and
              always know how to reach us.
            </p>
            <div className="trust-points">
              <span>✓ &nbsp; Clear, upfront terms</span>
              <span>✓ &nbsp; Identity checks that protect everyone</span>
              <span>✓ &nbsp; A real person when you need one</span>
            </div>
            <Link className="button button-dark" href="/dashboard">
              Get started <Arrow />
            </Link>
          </div>
        </div>
      </section>

      {/* ───────── News ───────── */}
      {updates.length > 0 && (
        <section className="news-section wrap">
          <div className="news-heading">
            <div>
              <div className="section-kicker">From Connect Hub</div>
              <h2>Notes &amp; updates</h2>
            </div>
            <span>Helpful news from our team</span>
          </div>
          <div className="news-grid">
            {updates.map((item) => (
              <article className="news-card" key={item.id}>
                <time>
                  {new Date(item.created_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Footer ───────── */}
      <footer className="footer">
        <div className="wrap footer-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">c</span> Connect Hub
          </Link>
          <span>© 2026 Connect Hub Financial. A concept platform.</span>
          <div>
            <a href="#trust">Privacy</a>
            <a href="#trust">Terms</a>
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
