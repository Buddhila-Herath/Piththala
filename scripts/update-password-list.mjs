#!/usr/bin/env node
/**
 * Rebuilds data/passwords/common-10plus.txt from a pinned SecLists commit (owner decision D4).
 * Procedure and provenance: data/passwords/PROVENANCE.md.
 *
 *   node scripts/update-password-list.mjs <seclists-commit-sha> <expected-source-sha256>
 *   node scripts/update-password-list.mjs --verify      # checks the committed file against PROVENANCE.md
 *
 * The source checksum must match before anything is written, so a changed or tampered upstream file
 * is refused. Derivation: decode `$hex[...]` entries, lower-case, keep 10–128 characters (the app's password length rule), remove
 * duplicates, sort by code point.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const SOURCE_PATH = "Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt";
const OUT = "data/passwords/common-10plus.txt";
const PROVENANCE = "data/passwords/PROVENANCE.md";
const MIN = 10;
const MAX = 128;

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

export function derive(text) {
  const set = new Set();
  for (const raw of text.split("\n")) {
    let line = raw.replace(/\r$/, "");
    // Breach lists write passwords with unusual characters as $hex[...]; decode them to real text.
    const hex = /^\$hex\[([0-9a-f]+)\]$/i.exec(line);
    if (hex) line = Buffer.from(hex[1], "hex").toString("utf8");
    line = line.toLowerCase();
    const length = [...line].length;
    if (length >= MIN && length <= MAX) set.add(line);
  }
  return [...set].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join("\n") + "\n";
}

function verify() {
  const provenance = readFileSync(PROVENANCE, "utf8");
  const expected = provenance.match(/Derived file SHA-256: `([0-9a-f]{64})`/)?.[1];
  if (!expected) throw new Error("No derived checksum in PROVENANCE.md");
  const actual = sha256(readFileSync(OUT));
  if (actual !== expected) throw new Error(`Checksum mismatch: ${actual} != ${expected}`);
  console.log(`${OUT} matches PROVENANCE.md (${expected})`);
}

async function update(commit, expectedSource) {
  if (!/^[0-9a-f]{40}$/.test(commit ?? "")) throw new Error("Pass the full 40-character SecLists commit SHA");
  if (!/^[0-9a-f]{64}$/.test(expectedSource ?? "")) throw new Error("Pass the expected source SHA-256");
  const url = `https://raw.githubusercontent.com/danielmiessler/SecLists/${commit}/${SOURCE_PATH}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== expectedSource) throw new Error(`Source checksum mismatch: ${actual} != ${expectedSource}`);
  const derived = derive(bytes.toString("utf8"));
  writeFileSync(OUT, derived);
  console.log(`source ${actual}\nderived ${sha256(derived)} (${derived.split("\n").length - 1} entries)`);
  console.log("Update PROVENANCE.md with the commit, both checksums, the entry count and today's date.");
}

const [arg1, arg2] = process.argv.slice(2);
if (arg1 === "--verify") verify();
else if (arg1) await update(arg1, arg2);
else console.error("Usage: see the header of this file.");
