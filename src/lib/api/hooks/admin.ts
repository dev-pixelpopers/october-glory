"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import type {
  AppointmentVolumePoint,
  AuditLog,
  AuditLogFilters,
  Client,
  LoyaltyEconomyPoint,
  Paginated,
  RevenueGranularity,
  RevenuePoint,
  WorkerUtilizationPoint,
} from "../types";

export function useRevenueAnalytics(granularity: RevenueGranularity) {
  return useQuery({
    queryKey: ["analytics", "revenue", granularity],
    queryFn: () =>
      api
        .get<{ data: RevenuePoint[] }>("/admin/analytics/revenue", { params: { granularity } })
        .then((r) => r.data),
  });
}

export function useAppointmentVolume() {
  return useQuery({
    queryKey: ["analytics", "volume"],
    queryFn: () =>
      api
        .get<{ data: AppointmentVolumePoint[] }>("/admin/analytics/appointment-volume")
        .then((r) => r.data),
  });
}

export function useWorkerUtilization() {
  return useQuery({
    queryKey: ["analytics", "utilization"],
    queryFn: () =>
      api
        .get<{ data: WorkerUtilizationPoint[] }>("/admin/analytics/worker-utilization")
        .then((r) => r.data),
  });
}

export function useLoyaltyEconomy() {
  return useQuery({
    queryKey: ["analytics", "loyalty-economy"],
    queryFn: () =>
      api
        .get<{ data: LoyaltyEconomyPoint[] }>("/admin/analytics/loyalty-economy")
        .then((r) => r.data),
  });
}

export function useAuditLogs(filters: AuditLogFilters = {}) {
  return useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: () =>
      api.get<Paginated<AuditLog>>("/admin/audit-logs", { params: { ...filters } }),
  });
}

/* ------------------------------- Image uploads -------------------------------- */

export type UploadFolder = "services" | "products" | "packages" | "categories" | "workers";

/** Upload an image; resolves to its public URL, saved on a record like a pasted URL. */
export function useUploadImage(folder: UploadFolder) {
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("image", file);
      form.append("folder", folder);
      return api
        .postForm<{ url: string; path: string }>("/admin/uploads/image", form)
        .then((r) => r.url);
    },
  });
}

/** Upload a video; resolves to its public URL, saved on a record like a pasted URL. */
export function useUploadVideo(folder: UploadFolder = "products") {
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("video", file);
      form.append("folder", folder);
      return api
        .postForm<{ url: string; path: string }>("/admin/uploads/video", form)
        .then((r) => r.url);
    },
  });
}

/* ------------------------------- Clients & membership ------------------------- */

/**
 * A client row in the admin Clients tab. Extends the shared `Client` type with the
 * profile fields carried over by the customer import and the no-show history.
 */
export type ClientRecord = Client & {
  birthdate: string | null;
  gender: string | null;
  address: string | null;
  /** Masked summary only, e.g. "Visa ending in 1234". */
  card_on_file: string | null;
  /** Imported "No Shows/Cancel" total from the previous system; never changes. */
  legacy_no_show_count: number;
  /** Bookings marked as no-show in this system. */
  no_show_appointments_count: number;
  /** legacy_no_show_count + no_show_appointments_count */
  no_show_count: number;
  imported_at: string | null;
};

export function useClients(filters: { q?: string; members?: boolean; noShows?: boolean; page?: number } = {}) {
  return useQuery({
    queryKey: ["clients", filters],
    queryFn: () =>
      api.get<Paginated<ClientRecord>>("/admin/clients", {
        params: {
          q: filters.q || undefined,
          members: filters.members ? 1 : undefined,
          no_shows: filters.noShows ? 1 : undefined,
          page: filters.page,
        },
      }),
  });
}

/* ------------------------------ Customer import ------------------------------- */

export interface ClientImportResult {
  /** The file's header row, as written. */
  headers: string[];
  total_rows: number;
  imported: number;
  updated: number;
  unchanged: number;
  skipped_no_email: number;
  skipped_existing_account: number;
  ignored_summary_rows: number;
  errors: { row: number; email: string | null; message: string }[];
  /** Rows with no email, with every original column, for follow-up. */
  no_email_rows: { row: number; values: string[] }[];
  dry_run: boolean;
}

/** Upload a customer export (.xlsx/.csv). `dryRun` returns the exact preview and saves nothing. */
export function useImportClients() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const form = new FormData();
      form.append("file", file);
      form.append("dry_run", dryRun ? "1" : "0");
      return api
        .postForm<{ data: ClientImportResult }>("/admin/clients/import", form)
        .then((r) => r.data);
    },
    onSuccess: (result) => {
      if (!result.dry_run) qc.invalidateQueries({ queryKey: ["clients"] });
    },
  });
}

/** Make a client a member (optionally until a date), or end their membership. */
export function useUpdateMembership() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; is_member: boolean; ends_at?: string | null }) =>
      api.put<{ data: Client }>(`/admin/clients/${id}/membership`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clients"] }),
  });
}
