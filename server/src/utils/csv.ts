// Writes tables as CSV files that Excel, Google Sheets and LibreOffice open correctly.

export type CsvValue = string | number | null;

/**
 * A cell that starts like a formula would be run by the spreadsheet, so that a task title could send data to a stranger.
 * The apostrophe makes it plain text. Numbers are written by us and need none.
 */
function toCell(value: CsvValue): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const text = /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The mark at the start tells Excel that the file is UTF-8. Without it, names with accents break. */
export function toCsv(header: string[], rows: CsvValue[][]): string {
  return `\uFEFF${[header, ...rows].map((row) => row.map(toCell).join(",")).join("\r\n")}\r\n`;
}
