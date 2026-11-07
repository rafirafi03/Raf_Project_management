export type CsvValue = string | number | null | undefined;

function escape(v: CsvValue) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Guard against spreadsheet formula injection from free-text fields.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(headers: string[], rows: CsvValue[][]) {
  return [headers, ...rows].map((r) => r.map(escape).join(",")).join("\r\n");
}

/** Triggers a download. Adds a BOM so Excel reads UTF-8 (₹, names) correctly. */
export function downloadFile(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([type.startsWith("text/csv") ? "﻿" + content : content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
