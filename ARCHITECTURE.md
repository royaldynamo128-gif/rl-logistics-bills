# RL Logistics Bills Architecture

## Overview
RL Logistics Bills is a full-stack enterprise web portal for managing logistics invoices, freight billing calculations, multi-column tabular data, and invoice dataset mutations.

---

## High-Level System Architecture

```mermaid
graph TD
    A[Next.js 16 App Router & React 19 Frontend] -->|Client Mutations| B[TanStack Query Cache Layer]
    B -->|Optimistic UI Updates| A
    A -->|API Route Handlers| C[Next.js Server Actions / API Routes]
    C -->|Type-Safe Queries| D[Prisma ORM Layer]
    D -->|Persistence| E[(PostgreSQL / SQLite Database)]
    
    subgraph QA & Verification Pipeline
        F[Vitest Unit Tests] -->|Calculations| A
        G[Playwright E2E Automation] -->|Browser Flows| A
        H[BackstopJS Visual Regression] -->|Layout Snapshots| A
        I[Lighthouse CI Audit] -->|Perf & Access Scores| A
    end
```

---

## Component & Service Architecture

1. **Frontend Presentation (`src/app/` & `src/components/`)**:
   - Built on Next.js 16 App Router and React 19.
   - Utilizes Tailwind CSS v4 and Base UI components for responsive multi-column invoice tables and dataset entry forms.

2. **State & Caching Architecture (`TanStack Query`)**:
   - Manages client-side cache invalidation and optimistic UI updates.
   - Ensures line-item table modifications render instantly before server persistence confirmation.

3. **Data Access & Schema (`prisma/schema.prisma` & `src/lib/prisma.ts`)**:
   - Type-safe database queries via Prisma ORM over PostgreSQL/SQLite.
   - Relational models for Invoices, Freight Charges, Customers, Line Items, and Audit Logs.

4. **Multi-Layer QA Infrastructure**:
   - **Vitest**: Unit testing for freight cost calculation formulas.
   - **Playwright**: End-to-end browser automation verifying multi-step invoice creation and authentication.
   - **BackstopJS**: Visual regression testing preventing DOM layout breaks across design iterations.
   - **Lighthouse CI**: Enforces 90+ performance, accessibility, and SEO benchmark scores.
