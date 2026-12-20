/**
 * CSV export with spreadsheet formula neutralization — 03-security-mechanism.md P12; spec p.11.
 * Cells starting with = + - @ TAB or CR are prefixed with a single quote; every cell is quoted.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function neutralizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "bigint" ? value.toString(10) : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [header.map(neutralizeCell).join(",")];
  for (const row of rows) lines.push(row.map(neutralizeCell).join(","));
  return `${lines.join("\r\n")}\r\n`;
}
