"use client";

import React from "react";
import { usePackages } from "@/lib/api/hooks/catalog";

/** "200.00" -> "$200". */
function priceLabel(price: string): string {
  const n = parseFloat(price);
  return Number.isFinite(n) ? `$${n.toLocaleString("en-US")}` : price;
}

// Shown until the API responds, so the block is never empty on first paint.
// Names only: prices come from the database, never from this file.
const FALLBACK: { name: string; price?: string }[] = [
  { name: "The Glorious Wig Package" },
  { name: "The Signature Wig Package" },
  { name: "The Introductory Wig Package" },
];

/**
 * The "Package Includes" price summary in the founder's-vision section — now
 * driven by the backend maintenance packages rather than hardcoded figures.
 */
export default function MaintenancePriceList() {
  const { data: packages } = usePackages("maintenance");

  const items =
    packages && packages.length > 0
      ? packages.map((p) => ({ name: p.name, price: priceLabel(p.price) }))
      : FALLBACK;

  return (
    <div className="flex flex-col gap-y-[var(--space-8)]">
      {items.map((item) => (
        <p
          key={item.name}
          className="gotham text-[length:var(--fs-body)] leading-[1.8] text-gray-300 font-light"
        >
          {item.name}
          {item.price && <>&nbsp;&nbsp;-&nbsp;&nbsp;{item.price}</>}
        </p>
      ))}
    </div>
  );
}
