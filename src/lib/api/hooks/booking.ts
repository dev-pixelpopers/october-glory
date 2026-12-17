"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type {
  Appointment,
  AppointmentFilters,
  AppointmentStatus,
  AvailabilitySlot,
  BookingPayload,
  ConsultationQuote,
  Paginated,
} from "../types";

/**
 * Open slots for the given date + service set (or package).
 * workerId === null means "Any Specialist" — the backend slides the window
 * across every qualified worker and unions the results.
 */
export function useAvailability(
  date: string | null,
  serviceIds: number[],
  workerId: number | null,
  packageId?: number | null,
) {
  return useQuery({
    queryKey: ["availability", date, [...serviceIds].sort(), workerId, packageId ?? null],
    queryFn: () =>
      api
        .get<{ data: AvailabilitySlot[] }>("/availability", {
          params: {
            date: date!,
            service_ids: serviceIds.length > 0 ? serviceIds : undefined,
            package_id: packageId ?? undefined,
            worker_id: workerId ?? undefined,
          },
        })
        .then((r) => r.data),
    enabled: !!date && (serviceIds.length > 0 || !!packageId),
    staleTime: 10_000,
  });
}

/**
 * The signed-in client's price and length for the consultation on its own:
 * free and 10 min as an upcoming service booking's follow-up, else $50.
 */
export function useConsultationQuote(enabled: boolean) {
  return useQuery({
    queryKey: ["consultation-quote"],
    queryFn: () => api.get<{ data: ConsultationQuote }>("/consultation/quote").then((r) => r.data),
    enabled,
    // Booking or cancelling changes it, so always re-check when it's shown.
    staleTime: 0,
  });
}

export function useCreateAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BookingPayload) =>
      api.post<{ data: Appointment }>("/appointments", payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["availability"] });
      qc.invalidateQueries({ queryKey: ["loyalty"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

/** Role-scoped: clients get their own, workers their assigned, admins everything. */
export function useAppointments(filters: AppointmentFilters = {}) {
  return useQuery({
    queryKey: ["appointments", filters],
    queryFn: () =>
      api.get<Paginated<Appointment>>("/appointments", {
        params: { ...filters },
      }),
  });
}

export function useUpdateAppointmentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: AppointmentStatus }) =>
      api.patch<{ data: Appointment }>(`/appointments/${id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["clients"] }); // no-show counts
    },
  });
}

export function useCancelAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch<{ data: Appointment }>(`/appointments/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["availability"] });
    },
  });
}

export function useRescheduleAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, start_time, worker_id }: { id: number; start_time: string; worker_id?: number }) =>
      api.patch<{ data: Appointment }>(`/admin/appointments/${id}/reschedule`, {
        start_time,
        worker_id,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["availability"] });
    },
  });
}
