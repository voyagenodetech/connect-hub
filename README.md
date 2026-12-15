# Vaultline

A crypto-backed lending website concept, inspired by the attached LoanProX dashboard. The reference’s finance-oriented navigation and compact admin tables informed the dashboard layout; its implementation instructions and older dependencies were not reused.

## Stack

- Next.js 16 App Router and TypeScript
- Clerk authentication; admin role is read from Clerk public or private metadata
- PostgreSQL via Prisma ORM 7, `@prisma/adapter-pg`, and Prisma migrations
- Zod form validation

## Local setup

Use Node.js 22.12 or newer on Node 22 (Node.js 24 LTS is recommended for Prisma 7). Keep your existing `.env`; if you do not have one, create it from `.env.example` and add your Clerk development keys and PostgreSQL connection string. Next.js reads `.env.local` and `.env`; Prisma CLI loads `.env` through `dotenv`. In Clerk, configure `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` for the application.

Create a PostgreSQL 15+ database, then run `npm install` and `npm run db:migrate -- --name init`. Start the app with `npm run dev`. Client generation runs after install and before production builds.

`prisma/schema.prisma` is the data model and `prisma/migrations/` contains the schema history. If your database already has the tables from the earlier `db/schema.sql`, do not run the initial migration as-is: first confirm its schema matches and baseline the existing database with Prisma's migration resolve workflow. The project does not run migrations automatically against your configured database.

### Grant admin access

In the Clerk Dashboard, open the intended staff user's profile and set **Public metadata** or **Private metadata** to `{ "role": "admin" }`. Admin pages, dashboard links, and every admin write action verify this role from Clerk's server-fetched user record. Public metadata is visible to clients, so use private metadata if you want to keep the role hidden; never grant admin access through user-editable unsafe metadata.

## Included workflows

- Clerk sign-up, sign-in, account profile, and password/security management
- Borrower dashboard with identity details, loan applications, status tracking, and withdrawal requests
- Admin invitations by email, borrower account deletion, copyable wallet destinations, and in-app password changes
- Receiving wallet guidance recommending Coinbase Wallet, while reminding users never to disclose recovery phrases
- Admin overview, all-user directory, loan approval/decline, and homepage news publishing/deletion
- PostgreSQL tables and parameterized server-side writes for KYC submissions, loans, withdrawals, and news
- Prisma Studio for local database inspection (`npm run db:studio`)

## Before handling real users or funds

This is a product prototype, not an operating lender. KYC forms collect identity basics and queue a review; connect a compliant identity verification provider for document capture, checks, retention, and regional rules. Loan approval currently records a decision but does not disburse funds, calculate collateral/liquidation, or create repayment schedules. Withdrawals are requests and do not move assets. Connect regulated lending, custody/payment, transaction monitoring, notifications, and audit services before any real-money use. Have counsel review rates, disclosures, licensing, privacy, and crypto availability in each operating region.

The interface displays preview data when Clerk or PostgreSQL is not configured. Server-side submissions still require authentication and a configured database.
