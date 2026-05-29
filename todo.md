# AccountXchange - Test Driven Development (TDD) Plan

**Objective**: Create a secure, zero-risk marketplace for buying and selling popular game accounts (Steam, PUBG, FreeFire, Clash of Clans, etc.) utilizing an Escrow system and legally binding transfer notices to eliminate scams.

**TDD Methodology**: For every feature, strictly follow the cycle: Write Test -> See it Fail -> Write Implementation -> See it Pass -> Refactor.

## Phase 1: Project Setup & Testing Foundation
- [ ] **Test**: Ensure test runners (Jest/Vitest) execute successfully on a dummy test.
- [ ] **Implement**: Set up Jest/Supertest for the Backend (Node.js/Express/tRPC).
- [ ] **Implement**: Set up Vitest and React Testing Library for the Frontend.
- [ ] **Implement**: Configure a CI/CD pipeline (GitHub Actions) to block PRs if tests fail.

## Phase 2: Database & Schemas (Backend First)
- [ ] **Test**: Write validation tests for `User` schema (must include strict KYC fields: Govt ID, Address).
- [ ] **Implement**: Create Prisma/Drizzle schema for `User`.
- [ ] **Test**: Write validation tests for `Game` and `AccountListing` schemas (handling dynamic variations like Clash of Clans TH 10/12, BGMI levels 20/40).
- [ ] **Implement**: Create `Game`, `AccountListing`, and `GameVariations` schemas.
- [ ] **Test**: Write state machine tests for `Transaction` and `Escrow` schemas.
- [ ] **Implement**: Create schemas for escrow banking to track held funds and transfer states.
- [ ] **Implement**: Create `TermsOfService` and `PrivacyPolicy` versioning and agreement logs to ensure legal enforceability.

## Phase 3: Core Backend, Security & Performance
- [ ] **Test**: Write tests verifying API rate limits and cache hits/misses.
- [ ] **Implement**: Integrate **Redis** for robust caching and strict rate-limiting per API call to prevent DDoS/spam.
- [ ] **Test**: Write tests to confirm logs and telemetry events are fired on critical actions.
- [ ] **Implement**: Add structured logging (Winston/Pino) and **PostHog** for data telemetry.
- [ ] **Test**: Write tests for file uploads (user avatars, KYC docs, game screenshots) to Supabase Storage.
- [ ] **Implement**: Integrate **Supabase Storage** as the backend for hosting user images securely.
- [ ] **Test**: Write tests for KYC document upload and verification workflows.
- [ ] **Implement**: Build secure KYC processing endpoints using Supabase URLs.

## Phase 4: Anti-Scam & Legal Government Notice System
- [ ] **Test**: Write unit tests for the PDF generation service verifying it includes buyer/seller KYC info, IPs, and timestamps.
- [ ] **Implement**: Build a `LegalNoticeGenerator` service. This generates a strict "Government-Compliant Digital Asset Transfer Notice" referencing local cyber laws and fraud penalties.
- [ ] **Test**: Write tests for the digital signature workflow endpoints.
- [ ] **Implement**: Build an endpoint requiring both parties to electronically sign the legal notice. The threat of legal action against verified identities deters scammers.

## Phase 5: The Escrow System (Razorpay)
- [ ] **Test**: Write tests simulating successful and failed escrow payment holds.
- [ ] **Implement**: Integrate **Razorpay** as the escrow bank ("scarecrow bank") that holds all buyer funds securely.
- [ ] **Test**: Write tests for the credential release workflow (Money Held -> Notice Signed -> Credentials Sent -> Buyer Confirms -> Money Released).
- [ ] **Implement**: Razorpay webhooks and internal state logic to automate the escrow timeline.

## Phase 5.5: Dispute Resolution & Account Protection
- [ ] **Test**: Write state machine tests for the "Dispute" state in Escrow.
- [ ] **Implement**: Build a Dispute Resolution workflow (evidence submission -> admin review -> fund redistribution).
- [ ] **Test**: Write tests for the "Warranty Hold" period (holding a % of funds for 7 days post-delivery to prevent immediate account recovery).
- [ ] **Implement**: Implement a timed warranty release mechanism and recovery protection logic.

## Phase 6: Core API Routes (tRPC)
- [ ] **Test**: Write API tests for user authentication and profile data fetching.
- [ ] **Implement**: Build secure tRPC routers for `users`.
- [ ] **Test**: Write API tests for creating and querying account listings with specific game variations.
- [ ] **Implement**: Build tRPC routers for `account_listings`.
- [ ] **Test**: Write tests for secure real-time messaging between buyer and seller.
- [ ] **Implement**: Build tRPC routers for internal chat (mandating on-platform communication to maintain evidence for disputes).

## Phase 7: Frontend Foundation & Architecture
- [ ] **Test**: Write component tests verifying the data provider wraps children correctly.
- [ ] **Implement**: Initialize **tRPC** and **Tanstack-Query** in the React application.
- [ ] **Test**: Write tests for Authentication and KYC UI components (simulating user input).
- [ ] **Implement**: Build Login, Registration, and mandatory KYC forms.
- [ ] **Test**: Write tests for the Phone OTP Verification flow.
- [ ] **Implement**: Integrate 100% Free Phone Verification (using Telegram Bot or WhatsApp Cloud API free tier) linked with Supabase Auth to verify user numbers without SMS costs.

## Phase 8: Frontend Features & Marketplace UI
- [ ] **Test**: Write tests for the Account Listing creation wizard (selecting games, specific stats, pricing).
- [ ] **Implement**: Build the "Sell Account" UI flow (including an "Account Security Checklist" to ensure recovery emails are updated).
- [ ] **Test**: Write tests for the Marketplace browsing and complex filtering UI.
- [ ] **Implement**: Build the Marketplace feed with dynamic filters (by game, level, price).
- [ ] **Test**: Write tests for the Checkout and Legal Agreement UI.
- [ ] **Implement**: Build the Checkout flow. This must display the generated Legal Notice PDF, require a digital signature checkbox, and open the Razorpay payment modal.

## Phase 8.5: Admin Control Plane
- [ ] **Test**: Write tests for admin-only access control (RBAC).
- [ ] **Implement**: Build Admin Dashboard for KYC manual approval/rejection, Dispute adjudication, and User moderation/banning.

## Phase 9: Launch & Security Audit (Zero Risk Execution)
- [ ] **Test**: Write End-to-End (E2E) tests using Playwright. Flow: Buyer logs in -> Finds account -> Pays Escrow -> Both sign legal notice -> Seller gives credentials -> Buyer confirms access -> Escrow pays seller.
- [ ] **Implement**: E2E test execution.
- [ ] **Security**: Conduct a final penetration test focusing on the Escrow state machine, Razorpay webhooks, and Admin RBAC to ensure zero risk of financial loss.
