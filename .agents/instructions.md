# AccountXchange — Agent Instructions & Architecture Reference

> **Purpose**: This file is the single source of truth for every AI agent, developer, or automated tool working on this codebase. Read it fully before making any changes. These are non-negotiable standards.

---

## 1. Project Overview

AccountXchange is a **zero-risk peer-to-peer marketplace** for trading digital game accounts (Steam, PUBG, FreeFire, Clash of Clans, etc.).

Core safety mechanism: a strict **Escrow + Legal Notice + Warranty Hold** pipeline ensures buyers cannot be scammed and sellers are legally accountable.

### Monorepo Structure

```
accountXchange/
├── apps/
│   ├── server/          # Hono + tRPC + Drizzle ORM backend (Bun runtime)
│   └── client/          # React 19 + TanStack Query + tRPC frontend (Bun runtime)
├── packages/
│   ├── ui/              # Shared React component library (@accountxchange/ui)
│   ├── eslint-config/   # Shared ESLint config
│   └── typescript-config/ # Shared TSConfig
├── .agents/
│   ├── skills/          # AI agent skill packs (supabase, postgres-best-practices)
│   └── instructions.md  # THIS FILE
```

**Package Manager**: `pnpm` (root orchestration) + `bun` (runtime inside each app)
**Build Orchestration**: Turborepo (`turbo run dev|build|lint`)

---

## 2. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| Runtime | **Bun** | Fast startup, native TypeScript, built-in test runner |
| Backend Framework | **Hono** | Lightweight, edge-compatible, fast middleware |
| API Layer | **tRPC v11** | End-to-end type-safety, no REST boilerplate |
| ORM | **Drizzle ORM** | Type-safe SQL, zero overhead, migrations support |
| Database | **NeonDB (PostgreSQL)** | Serverless Postgres, auto-scales |
| Auth & Storage | **Supabase** | Auth JWT, Storage buckets for images/KYC/legal PDFs |
| Frontend | **React 19 + TanStack Query** | Latest concurrent features, best-in-class data fetching |
| Styling | **TailwindCSS v4** | Utility-first, zero runtime |
| Payments | **Razorpay** | Escrow-compatible payments for Indian market |
| Telemetry | **PostHog** | Product analytics + event tracking |
| CI/CD | **GitHub Actions** | Automated test gates on every PR |

---

## 3. Architecture Principles

### 3.1 Layered Architecture (Backend)

The server strictly follows a **3-layer architecture**. Never mix concerns between layers.

```
┌─────────────────────────────────────────────┐
│  Transport Layer (Hono HTTP + tRPC handlers) │  ← Only parses request/response
├─────────────────────────────────────────────┤
│  Service / Business Logic Layer             │  ← Pure functions, no HTTP knowledge
│  (lib/legalNotice.ts, lib/audit.ts, etc.)  │
├─────────────────────────────────────────────┤
│  Data Access Layer (Drizzle ORM queries)    │  ← Only DB interactions
│  (db/schema.ts + inline in routers)        │
└─────────────────────────────────────────────┘
```

**Rule**: tRPC procedures are **thin controllers**. They validate input (Zod), call service functions, and return data. Complex logic lives in `src/lib/`.

### 3.2 Domain-Driven Module Structure (Backend)

New features must follow the existing module pattern:

```
src/
├── db/
│   ├── schema.ts       # ALL Drizzle table definitions + Zod schemas + TS types
│   └── init.ts         # Single DB client instance (singleton)
├── lib/
│   ├── audit.ts        # Audit logging service
│   ├── legalNotice.ts  # Legal notice generation service
│   ├── supabase.ts     # Supabase client + storage helpers
│   └── [feature].ts    # One file per service concern
├── trpc/
│   ├── index.ts        # tRPC init + base procedures (public/protected/admin)
│   ├── context.ts      # Request context factory (auth resolution)
│   ├── appRouter.ts    # Root router — composes all sub-routers
│   ├── userRoutes.ts   # User domain router
│   ├── accountRouter.ts # Account listings router
│   ├── escrowRouter.ts  # Escrow + Dispute routers
│   └── messageRouter.ts # Chat router
└── index.ts            # Hono app entry point (middleware + routes)
```

---

## 4. OOP & Design Principles (SOLID)

### S — Single Responsibility Principle
- Every file/module does **exactly one thing**
- `legalNotice.ts` only generates legal notices
- `audit.ts` only writes audit logs
- `schema.ts` only defines data shapes
- **Never** put business logic in `schema.ts` or DB queries in `lib/` files

### O — Open/Closed Principle
- New game types are added via `game_variations` rows in the DB — **zero code changes required**
- New escrow states are added to the `escrowStatusEnum` — state machine logic handles transitions
- Extend tRPC routers by adding new procedures; never modify existing procedure signatures

### L — Liskov Substitution Principle
- `protectedProcedure` and `adminProcedure` are proper substitutions of `publicProcedure`
- Any `publicProcedure` handler can be swapped to `protectedProcedure` without changing its logic

### I — Interface Segregation Principle
- tRPC routers are split by domain (`userRouter`, `accountRouter`, `escrowRouter`, `messageRouter`)
- Clients only import the slice of the router they need
- Do NOT create a monolithic "doEverything" router procedure

### D — Dependency Inversion Principle
- Business logic (e.g. `createLegalNotice`) depends on **abstractions** (db, models) not concrete queries
- The DB client is injected via import, not hardcoded inside service functions
- Storage paths are defined as constants in `BUCKETS` — services reference the constant, not raw strings

---

## 5. Design Patterns in Use

### 5.1 Repository Pattern (Data Access)
All DB queries are co-located in tRPC routers or `lib/` services. If a query is reused more than twice across routers, **extract it** to a `repositories/` file:
```
src/repositories/
  userRepository.ts    # findUserById, findUserByEmail, etc.
  listingRepository.ts # findActiveListings, findListingById, etc.
```

### 5.2 State Machine Pattern (Escrow)
The escrow lifecycle is a **finite state machine**. Transitions are strictly enforced:
```
created → funded → credentials_submitted → warranty_hold → released
                                         ↘ disputed → (resolved_buyer | resolved_seller)
                                                       ↘ refunded | released
```
**Rule**: Never skip states. Always check the current state before transitioning.

### 5.3 Facade Pattern (Supabase Storage)
`src/lib/supabase.ts` is a facade over the raw Supabase SDK. All storage operations go through it. Never call `supabase.storage` directly in routers.

### 5.4 Observer Pattern (Audit Logging)
`logEvent()` from `src/lib/audit.ts` must be called after every **critical state change**. It writes to the DB and stdout simultaneously, acting as a passive observer of domain events.

### 5.5 Factory Pattern (Context)
`createContext()` in `src/trpc/context.ts` is a factory that produces a typed `Context` object from a raw HTTP request. No router should ever read from the raw request directly.

---

## 6. Security Architecture

### Authentication Flow
```
Client → Bearer JWT (Supabase token)
  → Hono middleware (verifySupabaseToken)
  → Injects x-user-id header
  → createContext() resolves DB user + role
  → tRPC procedure checks ctx.userId / ctx.userRole
```

### Role-Based Access Control (RBAC)
| Procedure | Access |
|---|---|
| `publicProcedure` | Anyone, no auth |
| `protectedProcedure` | Authenticated + non-banned users only |
| `adminProcedure` | `role === "admin"` only |

**Rule**: Any procedure that mutates data or reads sensitive info MUST use at minimum `protectedProcedure`.

### KYC Gate
- **Sellers**: KYC must be `approved` to create a listing
- **Buyers**: KYC must be `approved` to initiate a purchase
- This prevents anonymous users from participating in financial transactions

### Secrets Management
- `SUPABASE_SERVICE_ROLE_KEY` — server-only, never shipped to client
- `DATABASE_URL` — server-only
- Client env vars — only publishable/anon keys
- **Never** commit `.env` to git. It is in `.gitignore`.

### Data Encryption
- KYC government ID numbers **must be encrypted at rest** (AES-256) before DB insertion (TODO marked in `userRoutes.ts`)
- Account credentials in escrow (`credentialsEncrypted`) must be encrypted with the buyer's public key on the **client** before sending

---

## 7. Database Design Principles

Follow the [Supabase Postgres Best Practices skill](./.agents/skills/supabase-postgres-best-practices/) at all times.

### Key Rules
1. **UUID primary keys** — use `uuid` with `defaultRandom()`. Never use auto-increment integers for user-facing IDs (prevents enumeration attacks).
2. **`defaultNow()` timestamps** — every table has `created_at` and `updated_at`. Update `updated_at` on every mutation.
3. **Soft deletes** — never `DELETE` financial records (escrow, legal notices, messages, audit logs). Use status flags (`status: "removed"`, `is_banned: true`).
4. **Foreign keys with appropriate `onDelete`** — use `cascade` for child records, `restrict` (default) for financial records to prevent accidental orphaning.
5. **Indexes on every column used in `WHERE`, `JOIN`, or `ORDER BY`** — see `index()` declarations in `schema.ts`.
6. **JSONB for dynamic data** — `gameVariationData`, `screenshotUrls`, `variationSchema` use JSONB. Don't create a column for every possible game stat.
7. **Decimal, not Float, for money** — all monetary amounts use `decimal(10,2)`. Never use `float` or `number` for currency.

### Adding New Tables
1. Define the Drizzle table in `src/db/schema.ts`
2. Add Zod validation schema in the same file
3. Export the TypeScript type inference
4. Add `relations()` if the table has FK relationships
5. Run `bun run db:generate` → review the SQL → `bun run db:push`
6. Never edit the generated migration SQL by hand

---

## 8. API Design Conventions (tRPC)

### Naming
- **Queries** (read): camelCase noun phrase — `getUser`, `getAllListings`, `getMyTransaction`
- **Mutations** (write): camelCase verb phrase — `createListing`, `signLegalNotice`, `raiseDispute`
- **Admin procedures**: prefixed with `admin` — `adminReviewKyc`, `adminBanUser`, `adminResolveDispute`

### Input Validation
- ALL inputs validated with **Zod v4** schemas defined in `schema.ts` and reused across routers
- Never trust client input. Always validate type, length, range, format.
- Enum values are always validated against Zod enums matching the DB enum

### Error Handling
Use `TRPCError` with the correct HTTP-equivalent codes:
| Code | When to use |
|---|---|
| `NOT_FOUND` | Resource doesn't exist |
| `UNAUTHORIZED` | No auth token |
| `FORBIDDEN` | Wrong role or not the resource owner |
| `CONFLICT` | Duplicate resource (email already exists) |
| `BAD_REQUEST` | Business rule violation (wrong state, missing checklist) |
| `INTERNAL_SERVER_ERROR` | Unexpected failures (storage upload failed) |

Never throw raw `Error`. Always throw `TRPCError`.

### Pagination
All list endpoints support `{ page: number, limit: number }` with `limit` capped at 50–100 entries. Never return unbounded lists.

---

## 9. Frontend Architecture

### Component Structure
```
src/
├── api/
│   └── provider.tsx     # tRPC + TanStack Query providers (wrap entire app)
├── components/
│   ├── ui/              # Primitive components (Button, Card, Input, etc.)
│   ├── marketplace/     # Marketplace-specific components
│   ├── escrow/          # Checkout and escrow flow components
│   ├── admin/           # Admin dashboard components
│   └── auth/            # Login, Register, KYC form components
├── lib/
│   └── utils.ts         # cn(), formatCurrency(), etc.
└── App.tsx              # Route definitions
```

### Data Fetching Rules
- **Never** use `fetch()` or `axios` directly. All data fetching goes through **tRPC + TanStack Query**.
- Server state lives in TanStack Query cache. Local-only UI state lives in `useState`.
- Optimistic updates only for non-financial operations (e.g. marking messages as read).
- **Never** optimistically update escrow state — always wait for server confirmation.

### Component Rules
- **Dumb components** receive only props, no data fetching
- **Smart components** (pages/features) handle data fetching and pass data down
- All components must be TypeScript — no `any` types
- Export components as **named exports**, not default exports

---

## 10. Traffic & Scalability Design

### Caching Strategy (Redis — to be implemented)
| Data | TTL | Strategy |
|---|---|---|
| Game list | 1 hour | Cache-aside |
| Public marketplace listings | 5 minutes | Cache-aside + invalidate on new listing |
| User profile | 10 minutes | Cache-aside + invalidate on KYC update |
| Escrow transaction | NO CACHE | Always read from DB (financial data must be fresh) |

### Rate Limiting (Redis — to be implemented)
| Endpoint | Limit |
|---|---|
| Authentication | 10 req/min per IP |
| Listing creation | 5 req/hour per user |
| Message send | 30 req/min per user |
| File upload URL generation | 10 req/min per user |
| Admin endpoints | 100 req/min per admin |

### Horizontal Scaling
- The Hono server is **stateless** — all state is in Postgres and Redis
- Safe to run multiple instances behind a load balancer
- Supabase Storage is CDN-backed — no server-side file storage
- NeonDB handles connection pooling automatically

### Database Performance
- Use `.limit()` on all queries — never unbounded selects
- Use database indexes (defined in `schema.ts`) — never filter/sort in application code
- Use `select({ field1, field2 })` projections — never `select()` all columns on hot paths
- Escrow financial queries use `for update` row locks when transitioning states (deadlock prevention per lock-deadlock-prevention.md skill)

---

## 11. The Anti-Scam Pipeline (Business Logic — Do Not Break)

This is the core value proposition. The following sequence is **immutable**:

```
1. Buyer initiates purchase → escrow record created, listing locked ("under_review")
2. Buyer pays via Razorpay → funds held in escrow ("funded")
3. Legal notice auto-generated with KYC snapshots of both parties
4. BOTH parties must digitally sign the legal notice ("buyer_signed" → "seller_signed" → "both_signed")
5. Seller submits encrypted account credentials (only possible after "both_signed")
6. Buyer confirms they have access → 7-day warranty hold begins ("warranty_hold")
7. Listing marked as "sold"
8. After 7 days (or buyer releases early) → funds released to seller ("released")
   OR buyer raises dispute → escrow frozen → admin reviews → fund redistribution
```

**Any code that bypasses or short-circuits this pipeline is a critical bug.**

---

## 12. Code Quality Standards

### Must-Follow Rules
1. **No `any` types** — use `unknown` and narrow with Zod or type guards
2. **No inline SQL** — all queries use Drizzle ORM builders
3. **No `console.log`** in production paths — use `logEvent()` for business events, `console.error` for errors
4. **No hardcoded strings** for statuses/roles — always use the enum values from the schema
5. **No `.env` values in code** — access via `process.env.VARIABLE_NAME` with startup validation
6. **Audit log every mutation** — call `logEvent()` after every successful state-changing mutation

### TypeScript Standards
- `strict: true` in all tsconfigs
- Infer types from Drizzle schema using `typeof table.$inferSelect` — never define duplicate types
- Zod schemas defined in `schema.ts` are the single source of truth for validation shapes

### Testing Standards (TDD — Phase 1 of todo.md)
- Write the test first, then the implementation
- Unit tests for all `lib/` service functions
- Integration tests for all tRPC procedures using Supertest
- E2E tests for the full escrow pipeline using Playwright
- Minimum 80% coverage on `src/lib/` and `src/trpc/`

---

## 13. Supabase Storage Buckets

| Bucket | Visibility | Contents |
|---|---|---|
| `avatars` | **Public** | User profile images |
| `game-icons` | **Public** | Game icons and banners |
| `account-screenshots` | **Public** | Listing proof images |
| `kyc-documents` | **Private** | Government ID scans (signed URLs only) |
| `legal-notices` | **Private** | Generated legal notice PDFs (signed URLs only) |
| `dispute-evidence` | **Private** | Dispute evidence files (signed URLs only) |

**Rule**: Never serve private bucket files via public URLs. Always use `getSignedUrl()` from `src/lib/supabase.ts` with the shortest possible expiry.

---

## 14. Environment Variables Reference

### Server (`apps/server/.env`)
```env
DATABASE_URL=          # NeonDB PostgreSQL connection string
SUPABASE_URL=          # https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=  # SECRET — server only, never expose
CLIENT_URL=            # Frontend origin (CORS allowlist)
PORT=8989
REDIS_URL=             # (future) Redis connection string
RAZORPAY_KEY_ID=       # (future) Razorpay API key
RAZORPAY_SECRET=       # (future) Razorpay secret — server only
```

### Client (`apps/client/.env`)
```env
VITE_API_URL=          # Backend URL (http://localhost:8989 in dev)
VITE_SUPABASE_URL=     # Same as server SUPABASE_URL
VITE_SUPABASE_ANON_KEY= # Publishable key — safe to expose
VITE_RAZORPAY_KEY_ID=  # (future) Publishable Razorpay key
```

---

*Last updated: 2026-05-27 — AccountXchange v1.0*
