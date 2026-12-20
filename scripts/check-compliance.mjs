#!/usr/bin/env node
/**
 * Checks docs/standards-compliance.md against the checklist items in docs/guidelines/NN-*.md.
 *
 * - every checklist item ("- [ ] **ID**") has exactly one register row keyed "NN/ID"
 * - the register has no row for an ID that is not in a guide, and no duplicate rows
 * - every status is one of the six approved statuses
 *
 * Usage: node scripts/check-compliance.mjs [--summary]
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const guideDir = join(root, "docs", "guidelines");
const registerPath = join(root, "docs", "standards-compliance.md");

export const STATUSES = [
  "Implemented and Verified",
  "Implemented but Unverified",
  "Partially Implemented",
  "Planned",
  "Blocked",
  "Not Applicable",
];

/** "Planned (M2)" and "Not Applicable" need their qualifier; the rest must match exactly. */
function statusOf(cell) {
  const text = cell.replace(/\*/g, "").trim();
  if (/^Planned \(M\d+\)$/.test(text)) return "Planned";
  return STATUSES.find((s) => s !== "Planned" && text === s) ?? null;
}

function guideItems() {
  const items = [];
  for (const file of readdirSync(guideDir).sort()) {
    const match = /^(\d{2})-.*\.md$/.exec(file);
    if (!match) continue;
    const text = readFileSync(join(guideDir, file), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const item = /^\s*- \[[ x]\] \*\*([A-Z][A-Z0-9]*[0-9])\b/.exec(line);
      if (item) items.push(`${match[1]}/${item[1]}`);
    }
  }
  return items;
}

function registerRows() {
  const rows = [];
  for (const line of readFileSync(registerPath, "utf8").split(/\r?\n/)) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 4 || !/^\d{2}\/[A-Z][A-Z0-9]*[0-9]$/.test(cells[1])) continue;
    rows.push({ key: cells[1], status: cells[2] });
  }
  return rows;
}

const items = guideItems();
const rows = registerRows();
const errors = [];

const dupItems = items.filter((k, i) => items.indexOf(k) !== i);
for (const k of new Set(dupItems)) errors.push(`guide lists ${k} more than once`);

const seen = new Map();
for (const row of rows) {
  if (seen.has(row.key)) errors.push(`duplicate register row ${row.key}`);
  seen.set(row.key, row);
  if (!statusOf(row.status)) errors.push(`${row.key}: status "${row.status}" is not an approved status`);
}
const itemSet = new Set(items);
for (const k of items) if (!seen.has(k)) errors.push(`missing register row ${k}`);
for (const k of seen.keys()) if (!itemSet.has(k)) errors.push(`register row ${k} has no matching guide item`);

if (process.argv.includes("--summary") || errors.length === 0) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of seen.values()) {
    const s = statusOf(row.status);
    if (s) counts[s] += 1;
  }
  const perGuide = {};
  for (const k of items) perGuide[k.slice(0, 2)] = (perGuide[k.slice(0, 2)] ?? 0) + 1;
  console.log(
    `Guide checklist items: ${items.length} (${Object.entries(perGuide)
      .map(([g, n]) => `${g}:${n}`)
      .join(" ")})`,
  );
  console.log(`Register rows: ${seen.size}`);
  for (const [s, n] of Object.entries(counts)) console.log(`  ${s}: ${n}`);
}

if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log("Compliance register matches the guidelines.");
