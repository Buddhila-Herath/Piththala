# Performance baseline (lab, development machine)

Guide 04 M04, F09–F10 and R01. Reproduce with `npm run build`, `npx next start -p 3200` and `node scripts/perf-baseline.mjs http://localhost:3200`. These are **development-machine numbers for regression comparison, not production targets or field data**. Field data (RUM, CrUX) begins once a pilot deployment exists (M6).

**Run:** 2026-12-20, commit after "04: performance baseline". Windows 11 x64, Node 26.15, Next.js 16.5.3 production build, Chromium headless shell 161, database on Neon (remote, pooled). 40 sequential requests per route after 5 warm-ups. 3 browser runs per profile, median reported.

## Server latency (ms)

| Route            | Status |  p50 |   p95 |   max | Note                             |
| ---------------- | ------ | ---: | ----: | ----: | -------------------------------- |
| `/`              | 200    | 98.8 | 116.0 | 188.9 | One category query to Neon       |
| `/api/v1/health` | 200    | 80.9 | 110.6 | 136.4 | `SELECT 1` to Neon               |
| `/marketplace`   | 200    |  4.5 |   6.8 |  10.7 | No database access (placeholder) |

Database round trip reported by the health endpoint: p50 77 ms, p95 86 ms, max 218 ms (n=20). Network distance to Neon dominates server time. Choose a host region next to the Neon region (spec p.15).

## Home page, first load

| Asset      | Files |       Raw |      gzip |
| ---------- | ----: | --------: | --------: |
| JavaScript |     8 | 626,034 B | 194,753 B |
| CSS        |     1 |  20,716 B |   5,362 B |
| HTML       |     1 |  24,824 B |   5,778 B |

**Change in this commit:** Zod was reaching the browser through `src/lib/domain/values.ts` (imported by the language switcher via i18n config). The wire schemas moved to `src/lib/domain/wire.ts`. JavaScript fell from 224,280 B to 194,753 B gzip (−29.5 KB, −13%).

## Lab Web Vitals for `/`

| Profile                          |   TTFB |    LCP | CLS |     Load |
| -------------------------------- | -----: | -----: | --: | -------: |
| Mobile, 390 px, 4× CPU, ~Slow 4G | 151 ms | 692 ms |   0 | 2,421 ms |
| Desktop, 1440 px, unthrottled    | 108 ms | 236 ms |   0 |   199 ms |

LCP and CLS come from `PerformanceObserver` in Chromium, not Lighthouse. INP needs real interactions and is measured from field data in M6.

## Starting budgets (project decisions, revisit at M3)

| Metric                    | Budget                               | Current  |
| ------------------------- | ------------------------------------ | -------- |
| Home first-load JS (gzip) | ≤ 200 KB, no increase without review | 194.8 KB |
| Mobile lab LCP            | ≤ 2.5 s                              | 0.69 s   |
| CLS                       | ≤ 0.1                                | 0        |
| API p95 on this machine   | ≤ 250 ms                             | 111 ms   |
