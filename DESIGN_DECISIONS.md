# RL Logistics Bills Design Decisions & Technical Trade-offs

This document outlines key technical decisions made during the architecture of RL Logistics Bills.

---

## 1. Next.js 16 App Router & React 19 vs. Traditional SPA

- **Decision**: Built the application on Next.js 16 App Router and React 19 rather than a standard single-page React app (Vite).
- **Rationale**: Server-side rendering (SSR) delivers fast initial page loads for large invoice datasets. Next.js API routes provide native server handlers for database transactions without needing a separate Express backend server.

---

## 2. Optimistic UI Updates via TanStack Query

- **Decision**: Integrated TanStack Query to manage client state and optimistic UI updates for dataset mutations.
- **Rationale**: Freight billing operators perform rapid inline table edits. Waiting for server HTTP round-trips creates UI lag. Optimistic updates render table changes instantly while handling rollback if a database mutation fails.

---

## 3. Prisma ORM for Type-Safe Data Persistence

- **Decision**: Used Prisma ORM with SQLite (local development) and PostgreSQL (production).
- **Rationale**: Prisma's declarative schema definition (`prisma/schema.prisma`) generates TypeScript types automatically, eliminating type mismatches between frontend API calls and database tables.

---

## 4. Multi-Layer Testing Architecture (Vitest + Playwright + BackstopJS)

- **Decision**: Implemented visual regression testing (BackstopJS) alongside E2E (Playwright) and unit tests (Vitest).
- **Rationale**: Financial invoice tables are sensitive to subtle layout breaks (e.g. column misalignments). Unit and E2E tests verify functional behavior but miss visual styling regressions; BackstopJS flags pixel shifts automatically.
