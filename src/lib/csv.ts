/**
 * One CSV cell: quoted when it holds a comma, quote or line break. Text that a spreadsheet would run as a formula
 * (starting with = + - @, a tab or a carriage return) gets a leading single quote; numbers such as -12.3 stay as they are. Pure.
 */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
