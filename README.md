# 🎮 AccountXchange

> [!WARNING]
> **ARCHIVED & DEPRECATED:** This repository is no longer maintained and has been archived. Operating a marketplace for buying and selling game accounts can violate the Terms of Service (ToS) of many major game publishers (such as Steam, Tencent, Supercell, etc.), which could potentially lead to legal complications or account bans. Use this codebase for educational purposes only.

> A robust, zero-risk, and legally compliant game account marketplace.

AccountXchange is a secure platform where gamers can buy and sell accounts for popular games (Steam, PUBG Mobile, Free Fire, Clash of Clans) without the fear of getting scammed. It enforces a strict **Escrow State Machine**, mandates **KYC Verification**, and automatically generates **Government-compliant Legal Transfer Notices** to ensure 100% secure transactions.

---

## 🌟 Key Features

*   **Zero-Risk Escrow System**: Funds are held securely and only released when the buyer confirms full access to the account.
*   **Legal Compliance**: Automatically generates binding Legal Transfer Notices (IT Act 2000 compliant) that both parties must digitally sign before credentials are exchanged.
*   **Identity Verification (KYC)**: Mandatory government ID verification via Supabase secure storage before users can sell accounts or withdraw funds.
*   **Security Checklist Enforcement**: Sellers must explicitly confirm the removal of recovery emails, linked phone numbers, and 2FA before listing.
*   **Listing Fee Integration**: Integrated Razorpay checkout for listing fees to prevent spam and ensure serious sellers.
*   **Admin Dispute Resolution Center**: Full admin dashboard to manage KYC approvals and adjudicate escrow disputes with submitted evidence.

---

## 🛠️ Tech Stack & Architecture

Built as a high-performance Monorepo using **Turborepo** and **Bun**.

### Frontend (`apps/client`)
*   **Framework**: React 19 (SPA via Bun HTTP Server)
*   **Styling**: Tailwind CSS v4 + Radix UI Primitives
*   **State & Data Fetching**: TanStack Query + tRPC Client
*   **Routing**: React Router DOM v6

### Backend (`apps/server`)
*   **API Framework**: Hono.js
*   **RPC Layer**: tRPC (End-to-end type safety)
*   **Database**: NeonDB (Serverless PostgreSQL)
*   **ORM**: Drizzle ORM
*   **Authentication & Storage**: Supabase (JWTs & RLS Policies)
*   **Payment Gateway**: Razorpay Integration

### Infrastructure (`packages/*`)
*   `@accountxchange/ui`: Shared React component library
*   `@accountxchange/eslint-config`: Shared linting rules
*   `@accountxchange/typescript-config`: Shared tsconfig bases

---

## 🚀 Getting Started

### Prerequisites
*   [Bun](https://bun.sh/) installed locally
*   A [Supabase](https://supabase.com/) Project
*   A [NeonDB](https://neon.tech/) Postgres Database
*   A [Razorpay](https://razorpay.com/) Account

### 1. Clone & Install
```bash
git clone https://github.com/your-username/accountXchange.git
cd accountXchange
bun install
```

### 2. Environment Variables
You need to set up environment variables in both the `apps/server` and `apps/client` directories.

**`apps/server/.env`**
```env
# Database
DATABASE_URL="postgresql://user:pass@ep-rest-of-url.neon.tech/dbname?sslmode=require"

# Supabase
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Razorpay
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_SECRET="your_razorpay_secret"
```

**`apps/client/.env`**
```env
VITE_API_URL="http://localhost:8989"
```

### 3. Database Migration
Push the Drizzle ORM schema to your Neon database:
```bash
cd apps/server
bun run db:push
```

### 4. Run the Development Server
Start both the Hono backend and the React frontend simultaneously using Turborepo:
```bash
# from the root directory
bun run dev
```
*   Client will run on `http://localhost:3000`
*   Server will run on `http://localhost:8989`

---

## 🛡️ Escrow Transaction Pipeline

To guarantee safety, every transaction follows a strict state machine defined in the Drizzle schema:

1.  **Funded**: Buyer pays the asking price into escrow.
2.  **Awaiting Legal Signatures**: Both parties digitally sign the system-generated Legal Transfer Notice.
3.  **Credentials Exchanged**: Seller provides credentials securely.
4.  **Warranty Hold**: A 24-48 hour cooling-off period where the buyer verifies full control (changing emails/passwords).
5.  **Released / Disputed**: Funds are either released to the seller or locked for Admin arbitration.

---

## 🤝 Contributing

Contributions are welcome! Please ensure you follow the established SOLID principles and architectural guidelines located in `.agents/instructions.md`.

1.  Fork the Project
2.  Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3.  Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4.  Push to the Branch (`git push origin feature/AmazingFeature`)
5.  Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.
