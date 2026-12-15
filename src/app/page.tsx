import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { getPrisma, type NewsRecord } from "@/lib/db";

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
      <nav className="topbar wrap">
        <Link className="brand" href="/">
          <span className="brand-mark">c</span> Connect Hub
        </Link>
        <div className="top-links">
          <a href="#how-it-works">How it works</a>
          <a href="#rates">Rates</a>
          <a href="#trust">Security</a>
          <Link href="/contact">Contact</Link>
        </div>
        <div className="top-actions">
          <Suspense
            fallback={
              <span className="button button-dark button-small">
                Get started
              </span>
            }
          >
            <Show when="signed-out">
              <SignInButton>
                <button className="text-button">Log in</button>
              </SignInButton>
              <SignUpButton>
                <button className="button button-dark button-small">
                  Get started <Arrow />
                </button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link
                className="button button-dark button-small"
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
          <h1>
            Your crypto stays yours.
            <br />
            <em>Your plans move forward.</em>
          </h1>
          <p className="hero-lede">
            Get a loan backed by your digital assets. No need to sell what you
            believe in. Clear terms, thoughtful support, and funds sent straight
            to your wallet.
          </p>
          <div className="hero-actions">
            <Suspense
              fallback={
                <span className="button button-dark">
                  Explore your options ↗
                </span>
              }
            >
              <Show when="signed-out">
                <SignUpButton>
                  <button className="button button-dark">
                    Explore your options <Arrow />
                  </button>
                </SignUpButton>
              </Show>
              <Show when="signed-in">
                <Link className="button button-dark" href="/dashboard">
                  Explore your options <Arrow />
                </Link>
              </Show>
            </Suspense>
            <a className="quiet-link" href="#how-it-works">
              See how it works <span>↓</span>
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
        <div className="hero-art">
          <div className="art-glow" />
          <div className="rate-card">
            <div className="rate-head">
              <span>YOUR LOAN SNAPSHOT</span>
              <span className="mini-pill">BTC · USD</span>
            </div>
            <p className="muted">Borrow up to</p>
            <div className="big-amount">
              $24,000<span>.00</span>
            </div>
            <div className="amount-rule" />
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
            <div className="collateral">
              <div className="coin">₿</div>
              <div>
                <b>Bitcoin stays in your wallet</b>
                <span>Your keys. Your control.</span>
              </div>
              <span className="check">✓</span>
            </div>
            <div className="chart-bars">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="chart-caption">
              <span>YOUR ASSETS, STILL YOURS</span>
              <span>01 — 24</span>
            </div>
          </div>
          <span className="float-note note-top">
            ✳ &nbsp; No sell-off needed
          </span>
          <span className="float-note note-bottom">
            <b>✓</b> &nbsp; Clear terms, always
          </span>
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
        </div>
      </section>
      <section className="trust-strip">
        <div className="wrap trust-inner">
          <span>BUILT FOR PEOPLE WHO THINK LONG TERM</span>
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
      {updates.length > 0 && (
        <section className="news-section wrap">
          <div className="section-kicker">FROM Connect Hub</div>
          <div className="news-heading">
            <h2>Notes & updates</h2>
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
      <section className="how-section wrap" id="how-it-works">
        <div className="section-kicker">SIMPLE BY DESIGN</div>
        <div className="section-heading">
          <h2>
            A little liquidity.
            <br />
            <em>A lot more breathing room.</em>
          </h2>
          <p>
            From your first application to your final repayment, you’ll know
            where you stand and what comes next.
          </p>
        </div>
        <div className="steps-grid">
          <article>
            <span className="step-no">01</span>
            <div className="step-icon">⌕</div>
            <h3>Find your fit</h3>
            <p>Choose an amount and repayment term that feels right for you.</p>
            <span className="step-foot">No credit check to explore</span>
          </article>
          <article>
            <span className="step-no">02</span>
            <div className="step-icon">◈</div>
            <h3>Apply with confidence</h3>
            <p>
              Complete an identity review, share your collateral details, and
              choose a receiving wallet.
            </p>
            <span className="step-foot">Your info stays protected</span>
          </article>
          <article>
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
      <section className="rates-section" id="rates">
        <div className="wrap rates-inner">
          <div>
            <div className="section-kicker">STRAIGHTFORWARD FROM THE START</div>
            <h2>
              Know the numbers.
              <br />
              <em>Keep your options.</em>
            </h2>
            <p>
              Your rate depends on your loan amount, term, and collateral. We’ll
              show you the full picture before you decide.
            </p>
            <Link className="button button-light" href="/dashboard">
              See your options <Arrow />
            </Link>
          </div>
          <div className="rate-table">
            <div>
              <span>Flexible loan amounts</span>
              <b>$500 — $100,000</b>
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
      <section className="trust-section wrap" id="trust">
        <div className="trust-stamp">
          c<span>Connect Hub</span>
        </div>
        <div>
          <div className="section-kicker">YOUR TRUST IS THE WHOLE POINT</div>
          <h2>
            Built for clarity.
            <br />
            <em>Designed with care.</em>
          </h2>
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
        </div>
      </section>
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
