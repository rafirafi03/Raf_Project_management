import { format as fmt, isValid, parseISO } from "date-fns";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "AED" | "SGD" | "AUD" | "CAD";
export type DateFormat = "dd MMM yyyy" | "dd/MM/yyyy" | "MM/dd/yyyy" | "yyyy-MM-dd";

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: "INR", label: "Indian Rupee (₹)" },
  { value: "USD", label: "US Dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "AED", label: "UAE Dirham (AED)" },
  { value: "SGD", label: "Singapore Dollar (S$)" },
  { value: "AUD", label: "Australian Dollar (A$)" },
  { value: "CAD", label: "Canadian Dollar (C$)" },
];

export const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: "dd MMM yyyy", label: "08 Nov 2026" },
  { value: "dd/MM/yyyy", label: "08/11/2026" },
  { value: "MM/dd/yyyy", label: "11/08/2026" },
  { value: "yyyy-MM-dd", label: "2026-11-08" },
];

const localeFor = (currency: CurrencyCode) => (currency === "INR" ? "en-IN" : "en-US");

const cache = new Map<string, Intl.NumberFormat>();
function nf(key: string, make: () => Intl.NumberFormat) {
  let f = cache.get(key);
  if (!f) {
    f = make();
    cache.set(key, f);
  }
  return f;
}

/** ₹1,00,000 — whole units unless the value has paise/cents. */
export function formatMoney(value: number, currency: CurrencyCode = "INR") {
  const hasFraction = Math.round(value * 100) % 100 !== 0;
  const key = `${currency}-${hasFraction}`;
  return nf(key, () =>
    new Intl.NumberFormat(localeFor(currency), {
      style: "currency",
      currency,
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    }),
  ).format(value || 0);
}

/** Compact for chart axes: ₹1.2L, ₹45K (INR) or $1.2M (others). */
export function formatMoneyCompact(value: number, currency: CurrencyCode = "INR") {
  const symbol = symbolFor(currency);
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
  if (currency === "INR") {
    if (abs >= 1e7) return `${sign}${symbol}${trim(abs / 1e7)}Cr`;
    if (abs >= 1e5) return `${sign}${symbol}${trim(abs / 1e5)}L`;
    if (abs >= 1e3) return `${sign}${symbol}${trim(abs / 1e3)}K`;
    return `${sign}${symbol}${abs}`;
  }
  if (abs >= 1e6) return `${sign}${symbol}${trim(abs / 1e6)}M`;
  if (abs >= 1e3) return `${sign}${symbol}${trim(abs / 1e3)}K`;
  return `${sign}${symbol}${abs}`;
}

export function symbolFor(currency: CurrencyCode) {
  const parts = new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
  }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? currency;
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
}

export function formatDate(value: string | null | undefined, pattern: DateFormat = "dd MMM yyyy") {
  const d = parseDate(value);
  return d ? fmt(d, pattern) : "—";
}

export function toISODate(d: Date) {
  return fmt(d, "yyyy-MM-dd");
}

export function todayISO() {
  return toISODate(new Date());
}

/** Accepts "example.com" and returns "https://example.com". */
export function normalizeUrl(value: string | null | undefined) {
  const v = (value ?? "").trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export function displayUrl(value: string) {
  return value.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}
