/** Loader for docs/contracts/permissions.csv (spec permission matrix A001–A116). */
import { readFileSync } from "node:fs";

export const ROLES = [
  "guest",
  "buyer",
  "applicant",
  "shop_admin",
  "shop_staff",
  "super_admin",
  "platform_staff",
] as const;
export type Role = (typeof ROLES)[number];
export interface MatrixRow {
  action: string;
  name: string;
  scope: string;
  values: Record<Role, string>;
}

export function loadMatrix(): MatrixRow[] {
  const lines = readFileSync("docs/contracts/permissions.csv", "utf8").trim().split("\n");
  const header = lines[0].split(",");
  if (header.join(",") !== ["action", "name", "scope", ...ROLES].join(","))
    throw new Error("permissions.csv header changed");
  return lines.slice(1).map((line) => {
    const m = /^(A\d{3}),"((?:[^"]|"")*)",([^,]+),(.*)$/.exec(line);
    if (!m) throw new Error(`malformed row: ${line}`);
    const cells = m[4].split(",");
    if (cells.length !== 7) throw new Error(`row ${m[1]} must have 7 role values`);
    return {
      action: m[1],
      name: m[2].replace(/""/g, '"'),
      scope: m[3],
      values: Object.fromEntries(ROLES.map((r, i) => [r, cells[i]])) as Record<Role, string>,
    };
  });
}
