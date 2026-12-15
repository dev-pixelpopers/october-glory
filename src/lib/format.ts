export function money(value: string | number): string {
  const n = typeof value === "string" ? parseFloat(value) : value;
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** A service price, or "By consultation" for services quoted by the stylist. */
export function servicePrice(price: string | number, byConsultation?: boolean): string {
  return byConsultation ? "By consultation" : money(price);
}

/** Shown in place of a price for a service with no price set in the database. */
export const UNAVAILABLE_LABEL = "Currently unavailable";

type PricedService = { current_price: string; price_by_consultation: boolean; has_price: boolean };

/**
 * Whether a service can be picked and booked on its own: it has a price in the
 * database, or is priced by consultation.
 */
export function isBookable(service: PricedService): boolean {
  return service.has_price;
}

/**
 * A service's price for the site's price tags: "$120" (cents only when there
 * are any), "By consultation" for services the stylist quotes, or
 * UNAVAILABLE_LABEL when no price has been set.
 */
export function servicePriceLabel(service: PricedService): string {
  if (!isBookable(service)) return UNAVAILABLE_LABEL;
  return service.price_by_consultation
    ? "By consultation"
    : `$${parseFloat(service.current_price).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/**
 * Shown with every service booking: a short consultation is part of each
 * visit, so Pro Consult is never added next to other services.
 */
export const SHORT_CONSULTATION_NOTE = "Short consultation included";

/** The price label of a free follow-up consultation. */
export const FREE_FOLLOW_UP_LABEL = "Free follow-up";

/** Shown under a total that includes consultation-priced services. */
export const CONSULTATION_NOTE =
  "Custom units are priced at your consultation — your stylist confirms the exact price before we begin.";

export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr${h > 1 ? "s" : ""}`;
  return `${h} hr${h > 1 ? "s" : ""} ${m} min`;
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** YYYY-MM-DD in local time (avoids the UTC shift of toISOString). */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
