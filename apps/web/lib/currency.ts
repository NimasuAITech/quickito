export interface CurrencyInfo {
  code: string;
  symbol: string;
  label: string;
  locale: string;
  usdRate: number;
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyInfo> = {
  INR: { code: "INR", symbol: "₹", label: "Indian Rupee (INR)", locale: "en-IN", usdRate: 84 },
  USD: { code: "USD", symbol: "$", label: "US Dollar (USD)", locale: "en-US", usdRate: 1 },
  EUR: { code: "EUR", symbol: "€", label: "Euro (EUR)", locale: "de-DE", usdRate: 0.92 },
  GBP: { code: "GBP", symbol: "£", label: "British Pound (GBP)", locale: "en-GB", usdRate: 0.79 },
  AED: { code: "AED", symbol: "AED ", label: "UAE Dirham (AED)", locale: "en-AE", usdRate: 3.67 },
  SGD: { code: "SGD", symbol: "S$", label: "Singapore Dollar (SGD)", locale: "en-SG", usdRate: 1.35 },
  AUD: { code: "AUD", symbol: "A$", label: "Australian Dollar (AUD)", locale: "en-AU", usdRate: 1.54 },
  CAD: { code: "CAD", symbol: "C$", label: "Canadian Dollar (CAD)", locale: "en-CA", usdRate: 1.38 },
  JPY: { code: "JPY", symbol: "¥", label: "Japanese Yen (JPY)", locale: "ja-JP", usdRate: 152 },
};

const EU_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
  "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

const COUNTRY_CURRENCY: Record<string, string> = {
  IN: "INR",
  US: "USD",
  GB: "GBP",
  UK: "GBP",
  AE: "AED",
  SG: "SGD",
  AU: "AUD",
  CA: "CAD",
  JP: "JPY",
};

export function currencyForCountry(countryCode: string | null | undefined): string {
  const cc = countryCode?.trim().toUpperCase();
  if (!cc) return "INR";
  if (COUNTRY_CURRENCY[cc]) return COUNTRY_CURRENCY[cc];
  if (EU_COUNTRIES.has(cc)) return "EUR";
  return "USD";
}

export function detectGeoFromHeaders(headers: Headers): { country: string; currency: string } {
  const vercelCountry = headers.get("x-vercel-ip-country");
  const cfCountry = headers.get("cf-ipcountry");
  const rawCountry = vercelCountry || cfCountry;

  if (rawCountry && rawCountry !== "XX") {
    const country = rawCountry.trim().toUpperCase();
    return { country, currency: currencyForCountry(country) };
  }

  const acceptLang = headers.get("accept-language") ?? "";
  const match = acceptLang.match(/[-_]([A-Z]{2})\b/i);
  if (match?.[1]) {
    const country = match[1].toUpperCase();
    return { country, currency: currencyForCountry(country) };
  }

  return { country: "IN", currency: "INR" };
}

export function convertFromUsd(amountUsd: number, currencyCode: string): number {
  const info = SUPPORTED_CURRENCIES[currencyCode] ?? SUPPORTED_CURRENCIES.USD!;
  const converted = amountUsd * info.usdRate;
  return currencyCode === "JPY" ? Math.round(converted) : Math.round(converted * 100) / 100;
}

export function formatCurrency(amount: number | string | null | undefined, currencyCode = "INR"): string {
  if (amount == null || amount === "") return "—";
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  const code = SUPPORTED_CURRENCIES[currencyCode] ? currencyCode : "INR";
  const info = SUPPORTED_CURRENCIES[code]!;
  try {
    return new Intl.NumberFormat(info.locale, {
      style: "currency",
      currency: code,
      maximumFractionDigits: code === "JPY" ? 0 : 2,
    }).format(num);
  } catch {
    return `${info.symbol}${num.toLocaleString("en-US")}`;
  }
}

export const DEFAULT_MODULE_PRICES_USD: Record<string, number> = {
  "qk-enquiry": 2.5,
  "qk-inventory": 2.5,
  "qk-bom": 2.5,
  "qk-sales": 2.5,
  "qk-purchase": 2.5,
  "qk-billing": 2.5,
  "qk-compliance": 2.5,
  branding: 2.5,
  "landing-page": 2.5,
  "file-service": 2.5,
  notifications: 2.5,
  "ai-gateway": 2.5,
  audit: 2.5,
  "feature-flags": 2.5,
  payments: 2.5,
  support: 2.5,
};
