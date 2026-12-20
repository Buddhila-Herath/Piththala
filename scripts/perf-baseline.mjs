#!/usr/bin/env node
/**
 * Repeatable lab baseline (04 M04, F09–F10, B01, R01). Run against a production build:
 *
 *   npm run build && npx next start -p 3200      # in one terminal
 *   node scripts/perf-baseline.mjs http://localhost:3200
 *
 * Measures, for the given origin:
 *   - server latency: 5 warm-up + 40 sequential requests per route, p50/p95/max in ms
 *   - database round trip as reported by /api/v1/health (latencyMs)
 *   - first-load JavaScript and CSS for "/" (raw and gzip bytes)
 *   - lab LCP and CLS for "/" in Chromium: mobile (390 px, 4× CPU slowdown, ~Slow 4G) and desktop
 *
 * These are development-machine numbers for regression comparison, not production targets.
 */
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";

const origin = (process.argv[2] ?? "http://localhost:3200").replace(/\/$/, "");
const SAMPLES = 40;
const WARMUP = 5;

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
const summary = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return { n: s.length, p50: +pct(s, 50).toFixed(1), p95: +pct(s, 95).toFixed(1), max: +s.at(-1).toFixed(1) };
};

async function latency(path) {
  for (let i = 0; i < WARMUP; i++) await (await fetch(origin + path)).arrayBuffer();
  const times = [];
  const statuses = new Set();
  for (let i = 0; i < SAMPLES; i++) {
    const t0 = performance.now();
    const res = await fetch(origin + path);
    await res.arrayBuffer();
    times.push(performance.now() - t0);
    statuses.add(res.status);
  }
  return { path, status: [...statuses].join(","), ...summary(times) };
}

async function dbLatency() {
  const values = [];
  for (let i = 0; i < 20; i++) values.push((await (await fetch(`${origin}/api/v1/health`)).json()).latencyMs);
  return summary(values);
}

async function firstLoadAssets() {
  const html = await (await fetch(origin + "/")).text();
  const urls = new Set();
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)) urls.add(m[1]);
  const totals = { js: { files: 0, raw: 0, gzip: 0 }, css: { files: 0, raw: 0, gzip: 0 } };
  for (const u of urls) {
    const buf = Buffer.from(await (await fetch(new URL(u, origin))).arrayBuffer());
    const kind = u.includes(".css") ? "css" : "js";
    totals[kind].files += 1;
    totals[kind].raw += buf.length;
    totals[kind].gzip += gzipSync(buf).length;
  }
  totals.html = { raw: Buffer.byteLength(html), gzip: gzipSync(html).length };
  return totals;
}

async function vitals(profile) {
  const browser = await chromium.launch();
  const context = await browser.newContext(
    profile === "mobile"
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 } },
  );
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    if (profile === "mobile") {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: (1.6 * 1024 * 1024) / 8,
        uploadThroughput: (750 * 1024) / 8,
      });
    }
    await page.addInitScript(() => {
      window.__lcp = 0;
      window.__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(origin + "/", { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return { ttfb: n.responseStart, load: n.loadEventEnd, lcp: window.__lcp, cls: window.__cls };
    });
    runs.push(nav);
    await page.close();
  }
  await browser.close();
  const med = (k) => [...runs.map((r) => r[k])].sort((a, b) => a - b)[1];
  return {
    profile,
    runs: runs.length,
    ttfbMs: +med("ttfb").toFixed(0),
    lcpMs: +med("lcp").toFixed(0),
    cls: +med("cls").toFixed(3),
    loadMs: +med("load").toFixed(0),
  };
}

const result = {
  measuredAt: new Date().toISOString(),
  origin,
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  latency: [await latency("/"), await latency("/api/v1/health"), await latency("/marketplace")],
  databaseRoundTripMs: await dbLatency(),
  firstLoad: await firstLoadAssets(),
  vitals: [await vitals("mobile"), await vitals("desktop")],
};
console.log(JSON.stringify(result, null, 2));
