# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

### Global Workflows (via Turborepo)
- **Build All**: `pnpm build`
- **Develop All**: `pnpm dev`
- **Lint All**: `pnpm lint`
- **Type Check All**: `pnpm check-types`
- **Format Code**: `pnpm format`

### App-Specific Development
- **Backend**: `pnpm dev --filter=server` (or `cd apps/server && bun run --hot src/index.ts`)
- **Frontend**: `pnpm dev --filter=client` (or `cd apps/client && bun --hot src/index.ts`)

## Architecture Overview

### High-Level Structure
The project is a monorepo managed by **Turborepo** with **pnpm workspaces**.

### Backend (`apps/server`)
- **Runtime**: Bun
- **API Framework**: Hono
- **Communication**: tRPC (provides end-to-end type safety with the frontend)
- **Database**: Neon (PostgreSQL) using **Drizzle ORM** for schema management and queries.

### Frontend (`apps/client`)
- **Runtime/Build**: Bun
- **Core**: React 19
- **State & Data**: Tanstack Query integrated with tRPC.
- **Styling**: Tailwind CSS and Shadcn UI.
- **Shared UI**: Uses a local workspace package `@accountxchange/ui` for reusable components.

### Project Goals (Reference `todo.md`)
- Implementing a high-trust gaming account marketplace.
- Key features: Escrow system (Razorpay), Legal Notice generation, and strict KYC verification.
- Strict adherence to TDD (Test-Driven Development) as outlined in the project plan.
