# Frontend Implementation Plan - AccountXchange

## 1. Architecture & Tech Stack
- **Framework**: React (Next.js/Vite - based on project setup)
- **API Client**: tRPC (Strongly typed end-to-end communication)
- **Data Fetching**: Tanstack Query (Caching, synchronization, and state management)
- **Styling**: Tailwind CSS + Shadcn UI (For a professional, trust-evoking financial interface)
- **Testing**: Vitest + React Testing Library (Unit/Integration) & Playwright (E2E)
- **Authentication**: Supabase Auth (Linked with phone verification)

## 2. Folder Structure
```text
apps/client/src/
├── api/              # tRPC client configuration and hooks
├── components/       # Reusable UI components
│   ├── ui/           # Atomic components (Buttons, Inputs via Shadcn)
│   ├── common/       # Layout, Navigation, Footer
│   ├── auth/         # Login, Registration, KYC forms
│   ├── marketplace/  # Listing cards, Filters, Feed
│   ├── escrow/       # Legal Notice viewer, Signature pad, Payment modal
│   └── admin/        # Admin-specific dashboards and controls
├── hooks/            # Custom business logic hooks
├── pages/            # Route-level components
├── store/            # Global state (Zustand/Context for UI state)
├── styles/           # Global CSS and Tailwind configurations
├── types/            # Shared TypeScript interfaces
└── utils/            # Formatting, Validation, PDF helpers
```

## 3. Implementation Roadmap (Mapped to TDD Plan)

### Stage 1: Foundation (Phase 1 & 7)
- [ ] **Testing Setup**: Configure Vitest and React Testing Library.
- [ ] **tRPC Integration**: Set up the tRPC provider and Tanstack Query client.
- [ ] **Auth Flow**: 
  - Implement Login/Registration pages.
  - Build the KYC submission wizard (Multi-step form for Govt ID, Address).
  - Implement Phone OTP verification UI (via Telegram/WhatsApp API integration).

### Stage 2: Marketplace & Listing (Phase 8)
- [ ] **Sell Flow**: 
  - Build the "Account Listing Wizard" with dynamic game variation selectors.
  - Implement the "Account Security Checklist" (Step-by-step verification for the seller).
- [ ] **Buyer Experience**: 
  - Implement the Marketplace Feed with advanced filtering (Price range, Game, Level).
  - Create the Account Detail page with trust badges (KYC verified, etc.).

### Stage 3: The Trust Engine - Escrow & Legal (Phase 5, 5.5, 8)
- [ ] **Checkout Workflow**: 
  - Integrate Razorpay payment modal.
  - Build the Legal Notice Viewer (PDF rendering).
  - Implement the Digital Signature checkbox/flow.
- [ ] **Transaction Tracking**: 
  - Create a "My Transactions" page to track the state machine (Payment $\rightarrow$ Signing $\rightarrow$ Delivery $\rightarrow$ Release).
  - Build the Dispute raising UI and evidence upload.

### Stage 4: Admin Control Plane (Phase 8.5)
- [ ] **Admin Dashboard**: 
  - User Management (KYC Review queue).
  - Dispute Management (Evidence viewer and decision triggers).
  - Platform Analytics and Moderation.

### Stage 5: Quality Assurance (Phase 9)
- [ ] **E2E Suite**: Implement Playwright tests for the critical "Happy Path" (Buy $\rightarrow$ Pay $\rightarrow$ Sign $\rightarrow$ Receive $\rightarrow$ Release).
- [ ] **UX Polish**: Accessibility (A11y) audit and performance optimization (Lighthouse).

## 4. State Management Strategy
- **Server State**: Handled entirely by Tanstack Query via tRPC.
- **UI State**: Zustand for lightweight global state (e.g., Modal states, User preferences).
- **Form State**: React Hook Form + Zod (for strict validation of KYC and Listing data).

## 5. Critical UX Goals
- **Trust-First Design**: Use a "Financial" aesthetic—clean whitespace, secure-looking icons, and clear status indicators.
- **Frictionless Onboarding**: Progressive disclosure in the KYC flow to avoid overwhelming users.
- **Mobile-First**: Ensure the Marketplace and Chat are fully responsive for mobile gamers.
