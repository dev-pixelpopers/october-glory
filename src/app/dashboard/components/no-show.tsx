"use client";

import React, { useEffect, useState } from "react";
import { UserX } from "lucide-react";
import { useUpdateAppointmentStatus } from "@/lib/api/hooks/booking";
import type { Appointment } from "@/lib/api/types";
import { shortDate, timeLabel } from "@/lib/format";
import { buttonGhost } from "./dashboard-shell";
import { Modal } from "./admin/service-manager";

/** Current time, refreshed every 30s so "No-Show" unlocks once a booking's start passes. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Same rule as the API: still scheduled (never checked in) and the start time has passed. */
export function canMarkNoShow(a: Appointment, now: number): boolean {
  return a.status === "scheduled" && new Date(a.start_time).getTime() <= now;
}

/** Row/card tint so no-shows stand out in lists. */
export const noShowRowClass = "bg-red-400/[0.06]";

/**
 * "No-Show" button with a confirm step. Shown (disabled) for scheduled bookings
 * that haven't started yet so staff can see why it isn't available.
 */
export function NoShowButton({ appointment, now, compact = false }: { appointment: Appointment; now: number; compact?: boolean }) {
  const [confirming, setConfirming] = useState(false);

  if (appointment.status !== "scheduled") return null;

  const allowed = canMarkNoShow(appointment, now);

  return (
    <>
      <button
        type="button"
        disabled={!allowed}
        onClick={() => setConfirming(true)}
        title={allowed ? "Mark this booking as a no-show" : "Available once the booking's start time has passed"}
        className={`gotham whitespace-nowrap ${compact ? "text-[13px] px-3 py-1.5" : "text-[13px] px-4 py-2"} rounded-full border transition-colors ${
          allowed
            ? "text-red-400 border-red-400/40 hover:bg-red-400/10 cursor-pointer"
            : "text-[var(--dash-text-faint)] border-[var(--dash-border)] opacity-60 cursor-not-allowed"
        }`}
      >
        No-Show
      </button>
      {confirming && <NoShowConfirmModal appointment={appointment} onClose={() => setConfirming(false)} />}
    </>
  );
}

function NoShowConfirmModal({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const update = useUpdateAppointmentStatus();
  const client = appointment.client?.name ?? "this client";

  return (
    <Modal title="Mark as no-show?" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <UserX className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          <p className="gotham text-[var(--dash-text-soft)] text-[15px] leading-relaxed">
            <strong className="text-[var(--dash-text)]">{client}</strong> didn&apos;t show up for{" "}
            <span className="text-[#cda873]">{appointment.booking_reference}</span> on {shortDate(appointment.start_time)} at{" "}
            {timeLabel(appointment.start_time)}
            {appointment.worker?.name ? ` with ${appointment.worker.name}` : ""}.
          </p>
        </div>
        <p className="gotham text-[var(--dash-text-muted)] text-[14px] leading-relaxed">
          The client gets an in-app notice, and this booking is added to their no-show count. Only confirm if they
          didn&apos;t arrive and didn&apos;t cancel.
        </p>
        {update.error && <p className="gotham text-red-400 text-[14px]">{update.error.message}</p>}
        <div className="flex justify-end gap-3 mt-2">
          <button type="button" onClick={onClose} className={buttonGhost}>Keep booking</button>
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => update.mutate({ id: appointment.id, status: "no_show" }, { onSuccess: onClose })}
            className="bg-red-500 hover:bg-red-600 disabled:opacity-40 text-white gotham font-bold text-[15px] px-6 py-3 rounded-full transition-colors cursor-pointer"
          >
            {update.isPending ? "Saving…" : "Confirm no-show"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
