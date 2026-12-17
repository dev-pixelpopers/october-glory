"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

/**
 * Square Web Payments SDK helpers.
 *
 * The backend decides sandbox vs production (SQUARE_ENVIRONMENT in
 * backend/.env) and hands us the public app ID, location ID and the matching
 * SDK URL — nothing about Square is configured on the frontend.
 */

export interface PaymentConfig {
  enabled: boolean;
  environment: "sandbox" | "production";
  application_id: string | null;
  location_id: string | null;
  sdk_url: string;
  currency: string;
}

/* ---- Minimal typings for the parts of the SDK we use ------------------- */

export interface SquareBillingContact {
  givenName?: string;
  familyName?: string;
  email?: string;
  phone?: string;
  addressLines?: string[];
  city?: string;
  state?: string;
  postalCode?: string;
  countryCode?: string;
}

export interface SquareVerificationDetails {
  amount: string;
  currencyCode: string;
  intent: "CHARGE";
  customerInitiated: boolean;
  sellerKeyedIn: boolean;
  billingContact: SquareBillingContact;
}

interface SquareTokenResult {
  status: "OK" | "Error" | "Invalid" | string;
  token?: string;
  errors?: Array<{ message?: string; field?: string; type?: string }>;
}

export interface SquareCard {
  attach(target: string | HTMLElement): Promise<void>;
  tokenize(details?: SquareVerificationDetails): Promise<SquareTokenResult>;
  destroy(): Promise<boolean>;
}

interface SquarePayments {
  card(options?: { style?: Record<string, Record<string, string>> }): Promise<SquareCard>;
}

declare global {
  interface Window {
    Square?: { payments(applicationId: string, locationId: string): SquarePayments };
  }
}

/* ---- Config ------------------------------------------------------------ */

export function usePaymentConfig() {
  return useQuery({
    queryKey: ["payments", "config"],
    queryFn: () => api.get<{ data: PaymentConfig }>("/payments/config").then((r) => r.data),
    staleTime: Infinity,
  });
}

/* ---- SDK loader -------------------------------------------------------- */

const sdkPromises = new Map<string, Promise<NonNullable<Window["Square"]>>>();

/** Inject the SDK script once per URL and resolve with window.Square. */
export function loadSquareSdk(src: string): Promise<NonNullable<Window["Square"]>> {
  const cached = sdkPromises.get(src);
  if (cached) return cached;

  const promise = new Promise<NonNullable<Window["Square"]>>((resolve, reject) => {
    if (window.Square) return resolve(window.Square);

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () =>
      window.Square ? resolve(window.Square) : reject(new Error("Square SDK failed to initialise."));
    script.onerror = () => {
      sdkPromises.delete(src);
      script.remove();
      reject(new Error("Could not load the secure card form. Check your connection and retry."));
    };
    document.head.appendChild(script);
  });

  sdkPromises.set(src, promise);
  return promise;
}

/** Split "Jane Q Doe" into Square's given/family name fields. */
export function splitName(full: string): Pick<SquareBillingContact, "givenName" | "familyName"> {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { givenName: parts[0] ?? "" };
  return { givenName: parts.slice(0, -1).join(" "), familyName: parts[parts.length - 1] };
}
