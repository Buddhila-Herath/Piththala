#!/usr/bin/env node
/**
 * Runs the production server the way it is deployed (`output: "standalone"`). Next.js leaves static
 * assets out of .next/standalone, so copy .next/static (and public/, if present) in, then start
 * server.js. `next start` is not used: it does not support standalone output.
 *
 * Usage: npm run build && npm run start:standalone   (PORT and HOSTNAME are read by server.js)
 */
import { cpSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";

const standalone = ".next/standalone";
if (!existsSync(`${standalone}/server.js`)) {
  console.error("No standalone build found. Run `npm run build` first.");
  process.exit(1);
}
cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });
if (existsSync("public")) cpSync("public", `${standalone}/public`, { recursive: true });

const server = spawn(process.execPath, ["server.js"], {
  cwd: standalone,
  stdio: "inherit",
  // "::" listens on IPv4 and IPv6 alike, so "localhost" works whichever one a client resolves it to.
  env: { ...process.env, HOSTNAME: process.env.HOSTNAME ?? "::" },
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
