"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  useAppointments,
  useCancelAppointment,
  useRescheduleAppointment,
} from "@/lib/api/hooks/booking";
import { useWorkers } from "@/lib/api/hooks/catalog";
import type { Appointment, AppointmentStatus } from "@/lib/api/types";
import { money, shortDate, timeLabel } from "@/lib/format";
import { buttonGhost, buttonGold, Card, inputClass, StatusBadge } from "../dashboard-shell";
import { NoShowButton, noShowRowClass, useNow } from "../no-show";
import { Modal } from "./service-manager";
import { Pagination } from "./audit-log-viewer";

const STATUSES: AppointmentStatus[] = [
  "scheduled", "checked_in", "in_progress", "completed", "cancelled", "no_show",
];

const INITIAL_FILTERS = {
  from: "",
  to: "",
  worker_id: "",
  status: "",
  page: 1,
};

/** Master booking table: filter by range/worker/status, cancel & reschedule. */
export default function MasterCalendar() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);

  const { data: workers } = useWorkers();
  const { data, isLoading } = useAppointments({
    from: filters.from || undefined,
    to: filters.to || undefined,
    worker_id: filters.worker_id ? Number(filters.worker_id) : undefined,
    status: (filters.status || undefined) as AppointmentStatus | undefined,
    page: filters.page,
  });
  const cancel = useCancelAppointment();
  const now = useNow();

  const set = (patch: Partial<typeof filters>) => setFilters({ ...filters, page: 1, ...patch });
  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const hasActiveFilters = Boolean(
    filters.from || filters.to || filters.worker_id || filters.status
  );

  return (
    <>
      <Card
        title="Master Calendar"
        action={
          hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="gotham text-[12px] text-[#cda873] hover:text-[#e4cc9e] transition-all cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#cba660]/30 hover:border-[#cba660] bg-[#cba660]/10"
              title="Reset all filters"
            >
              <RotateCcw size={12} />
              <span>Reset Filters</span>
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-2.5 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <input
              type="date"
              className={inputClass}
              value={filters.from}
              onChange={(e) => set({ from: e.target.value })}
              title="From date"
            />
            <input
              type="date"
              className={inputClass}
              value={filters.to}
              onChange={(e) => set({ to: e.target.value })}
              title="To date"
            />
            <select
              className={inputClass}
              value={filters.worker_id}
              onChange={(e) => set({ worker_id: e.target.value })}
            >
              <option value="">All specialists</option>
              {(workers ?? []).map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            <select
              className={inputClass}
              value={filters.status}
              onChange={(e) => set({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-1 px-1">
              <span className="gotham text-[12px] text-[var(--dash-text-muted)]">
                Active filters: {[
                  filters.from && `From: ${filters.from}`,
                  filters.to && `To: ${filters.to}`,
                  filters.worker_id && (workers?.find((w) => String(w.id) === filters.worker_id)?.name ?? "Specialist"),
                  filters.status && filters.status.replace(/_/g, " "),
                ].filter(Boolean).join(" · ")}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="gotham text-[12px] text-[#cda873] hover:text-[#e4cc9e] hover:underline transition-colors cursor-pointer flex items-center gap-1 font-medium ml-auto"
              >
                <RotateCcw size={12} />
                <span>Reset selection</span>
              </button>
            </div>
          )}
        </div>

        {isLoading && <p className="gotham text-[var(--dash-text-muted)] text-[15px]">Loading appointments…</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[var(--dash-border)]">
                {["Ref", "Date & Time", "Client", "Specialist", "Services", "Total", "Status", ""].map((h) => (
                  <th key={h} className="gotham text-[var(--dash-text-faint)] text-[12px] uppercase tracking-widest py-3 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dash-border-soft)]">
              {!isLoading && (data?.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--dash-text-faint)]">
                    <p className="gotham text-[14px]">No appointments found matching your filters.</p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-3 inline-flex items-center gap-1.5 gotham text-[12px] text-[#cda873] hover:underline cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Reset filter selection</span>
                      </button>
                    )}
                  </td>
                </tr>
              )}
              {(data?.data ?? []).map((a) => (
                <tr key={a.id} className={a.status === "no_show" ? noShowRowClass : undefined}>
                  <td className="gotham text-[#cda873] text-[14px] py-4 pr-4">{a.booking_reference}</td>
                  <td className="gotham text-[var(--dash-text)] text-[14px] pr-4 whitespace-nowrap">
                    {shortDate(a.start_time)}
                    <span className="text-[var(--dash-text-muted)]"> · {timeLabel(a.start_time)}</span>
                  </td>
                  <td className="gotham text-[var(--dash-text-soft)] text-[14px] pr-4">{a.client?.name}</td>
                  <td className="gotham text-[var(--dash-text-soft)] text-[14px] pr-4">{a.worker?.name}</td>
                  <td className="gotham text-[var(--dash-text-muted)] text-[13px] pr-4 max-w-[220px]">
                    {a.package && (
                      <span className="inline-block px-1.5 py-0.5 mb-1 rounded bg-[#cba660]/20 text-[#cda873] text-[10px] font-bold uppercase tracking-wider">
                        {a.package.name}
                      </span>
                    )}
                    <div>{a.services.map((s) => s.service_name).join(", ")}</div>
                  </td>
                  <td className="gotham font-bold text-[var(--dash-text)] text-[14px] pr-4">{money(a.total_amount)}</td>
                  <td className="pr-4"><StatusBadge status={a.status} /></td>
                  <td className="py-3">
                    {a.status === "scheduled" && (
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => setRescheduling(a)}
                          className="gotham text-[13px] text-[var(--dash-text-muted)] hover:text-[#cda873] px-3 py-1.5 rounded-full border border-[var(--dash-border)] transition-colors cursor-pointer"
                        >
                          Reschedule
                        </button>
                        <button
                          onClick={() => cancel.mutate(a.id)}
                          className="gotham text-[13px] text-[var(--dash-text-muted)] hover:text-red-400 px-3 py-1.5 rounded-full border border-[var(--dash-border)] transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <NoShowButton appointment={a} now={now} compact />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data && data.meta.last_page > 1 && (
          <Pagination
            page={data.meta.current_page}
            lastPage={data.meta.last_page}
            onChange={(p) => setFilters({ ...filters, page: p })}
          />
        )}
      </Card>

      {rescheduling && (
        <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} />
      )}
    </>
  );
}

function RescheduleModal({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const reschedule = useRescheduleAppointment();
  const [datetime, setDatetime] = useState("");

  return (
    <Modal title={`Reschedule — ${appointment.booking_reference}`} onClose={onClose}>
      <p className="gotham text-[var(--dash-text-muted)] text-[15px] mb-4">
        {appointment.client?.name} with {appointment.worker?.name} · currently{" "}
        {shortDate(appointment.start_time)} at {timeLabel(appointment.start_time)}
      </p>
      <input
        type="datetime-local"
        className={inputClass}
        value={datetime}
        onChange={(e) => setDatetime(e.target.value)}
      />
      {reschedule.error && (
        <p className="gotham text-red-400 text-[14px] mt-3">{reschedule.error.message}</p>
      )}
      <div className="flex justify-end gap-3 mt-6">
        <button onClick={onClose} className={buttonGhost}>Cancel</button>
        <button
          disabled={!datetime || reschedule.isPending}
          onClick={() =>
            reschedule.mutate(
              { id: appointment.id, start_time: datetime },
              { onSuccess: onClose },
            )
          }
          className={buttonGold}
        >
          {reschedule.isPending ? "Moving…" : "Confirm New Time"}
        </button>
      </div>
    </Modal>
  );
}
