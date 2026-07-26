# RL Logistics Bills Testing & Quality Assurance

## Overview
RL Logistics Bills features a comprehensive 4-tier QA pipeline ensuring zero functional, performance, or visual regressions.

---

## Test Commands

```bash
# Run unit tests with Vitest
pnpm test

# Run E2E browser automation tests with Playwright
pnpm test:e2e

# Run visual regression testing with BackstopJS
pnpm test:visual

# Run Lighthouse CI performance audits
pnpm lighthouserc
```

---

## QA Infrastructure Overview

1. **Unit Testing (Vitest)**: Tests freight cost calculations, tax rate functions, and helper utilities.
2. **E2E Automation (Playwright)**: Tests user authentication, protected routes, invoice creation forms, and dataset search filters.
3. **Visual Regression (BackstopJS)**: Compares DOM screenshot snapshots against baseline images to catch CSS/layout regressions.
4. **Lighthouse CI**: Enforces 90+ accessibility, performance, and SEO scores before build approval.
