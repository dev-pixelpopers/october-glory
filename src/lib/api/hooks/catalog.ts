"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import { servicePriceLabel } from "@/lib/format";
import type {
  Package,
  PackagePriceHistoryEntry,
  Product,
  ProductInstallStep,
  Service,
  ServiceCategory,
  ServicePriceHistoryEntry,
  Worker,
  WorkerSchedule,
} from "../types";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<{ data: ServiceCategory[] }>("/categories").then((r) => r.data),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string; kind?: ServiceCategory["kind"] }) =>
      api.post<{ data: ServiceCategory }>("/admin/categories", payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: number;
      name: string;
      description?: string | null;
      image?: string | null;
    }) =>
      api.put<{ data: ServiceCategory }>(`/admin/categories/${id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["packages"] });
    },
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["packages"] });
    },
  });
}

export function useServices(categoryId?: number) {
  return useQuery({
    queryKey: ["services", categoryId ?? "all"],
    queryFn: () =>
      api
        .get<{ data: Service[] }>("/services", { params: { category_id: categoryId } })
        .then((r) => r.data),
  });
}

/**
 * One service's live price label ("$120", or "By consultation"), by slug.
 *
 * The database is the only source of service prices: the site's content files
 * carry none. Reads the shared all-services query, so a page full of prices
 * makes one request. Undefined while loading, or for a slug with no service.
 */
export function useServicePrice(slug: string | undefined): string | undefined {
  const { data: services } = useServices();
  if (!slug || !services) return undefined;
  const service = services.find((s) => s.slug === slug);
  return service ? servicePriceLabel(service) : undefined;
}

/** One site page's live services, by its category slug (the /services/<slug> URL). */
export function useCategoryServices(categorySlug: string | undefined) {
  return useQuery({
    queryKey: ["services", "category", categorySlug],
    queryFn: () =>
      api
        .get<{ data: Service[] }>("/services", { params: { category: categorySlug } })
        .then((r) => r.data),
    enabled: !!categorySlug,
  });
}

/** Workers qualified to perform ALL of the given services (or package). */
export function useQualifiedWorkers(serviceIds: number[], packageId?: number | null) {
  return useQuery({
    queryKey: ["workers", "qualified", [...serviceIds].sort(), packageId ?? null],
    queryFn: () =>
      api
        .get<{ data: Worker[] }>("/workers", {
          params: {
            service_ids: serviceIds.length > 0 ? serviceIds : undefined,
            package_id: packageId ?? undefined,
          },
        })
        .then((r) => r.data),
    enabled: serviceIds.length > 0 || !!packageId,
  });
}

/* ------------------------------- Admin: services ------------------------------ */

export function usePriceHistory(serviceId: number | null) {
  return useQuery({
    queryKey: ["price-history", serviceId],
    queryFn: () =>
      api
        .get<{ data: ServicePriceHistoryEntry[] }>(`/admin/services/${serviceId}/price-history`)
        .then((r) => r.data),
    enabled: serviceId !== null,
  });
}

export interface ServicePayload {
  name: string;
  description?: string;
  image?: string | null;
  category_id?: number | null;
  duration_minutes: number;
  /** Ignored by the API when price_by_consultation is true. */
  price: string;
  price_by_consultation?: boolean;
  is_active?: boolean;
}

export function useCreateService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ServicePayload) =>
      api.post<{ data: Service }>("/admin/services", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdateService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: ServicePayload & { id: number }) =>
      api.put<{ data: Service }>(`/admin/services/${id}`, payload),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["price-history", vars.id] });
    },
  });
}

/**
 * Delete a service. One that is on past appointments comes back
 * `archived: true`: hidden everywhere, kept for booking history.
 */
export function useDeleteService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete<{ data: { archived: boolean } }>(`/admin/services/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["packages"] });
      qc.invalidateQueries({ queryKey: ["workers"] });
    },
  });
}

/* ------------------------------- Packages ------------------------------------ */

/** Public: active packages, optionally filtered to one marketing collection. */
export function usePackages(collection?: string) {
  return useQuery({
    queryKey: ["packages", collection ?? "all"],
    queryFn: () =>
      api
        .get<{ data: Package[] }>("/packages", { params: { collection } })
        .then((r) => r.data),
  });
}

export function usePackagePriceHistory(packageId: number | null) {
  return useQuery({
    queryKey: ["package-price-history", packageId],
    queryFn: () =>
      api
        .get<{ data: PackagePriceHistoryEntry[] }>(`/admin/packages/${packageId}/price-history`)
        .then((r) => r.data),
    enabled: packageId !== null,
  });
}

export interface PackagePayload {
  name: string;
  collection?: string | null;
  category_id?: number | null;
  tagline?: string | null;
  description?: string | null;
  image?: string | null;
  includes?: string[];
  not_included?: string | null;
  best_for?: string | null;
  is_featured?: boolean;
  is_active?: boolean;
  service_ids: number[];
  /** Omit/blank to default to the summed price of the selected services. */
  price?: string | null;
}

export function useCreatePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PackagePayload) =>
      api.post<{ data: Package }>("/admin/packages", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["packages"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdatePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: Partial<PackagePayload> & { id: number }) =>
      api.put<{ data: Package }>(`/admin/packages/${id}`, payload),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["packages"] });
      qc.invalidateQueries({ queryKey: ["package-price-history", vars.id] });
    },
  });
}

export function useDeletePackage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<{ data: Package }>(`/admin/packages/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["packages"] }),
  });
}

/* ------------------------------- Products ------------------------------------ */

/** Public shop catalog: active products, optionally one category. */
export function useProducts(category?: string) {
  return useQuery({
    queryKey: ["products", category ?? "all"],
    queryFn: () =>
      api
        .get<{ data: Product[] }>("/products", { params: { category } })
        .then((r) => r.data),
  });
}

/** Admin: every product including inactive ones. */
export function useAdminProducts() {
  return useQuery({
    queryKey: ["products", "admin"],
    queryFn: () => api.get<{ data: Product[] }>("/admin/products").then((r) => r.data),
  });
}

export interface ProductPayload {
  name: string;
  category?: string | null;
  description?: string | null;
  image?: string | null;
  gallery?: string[];
  background_image?: string | null;
  price: string;
  stock?: number | null;
  tags?: string[];
  length?: string | null;
  texture?: string | null;
  color?: string | null;
  what_she_wanted?: string | null;
  what_we_built?: string | null;
  how_she_wears_it?: string | null;
  video?: string | null;
  the_install?: ProductInstallStep[];
  is_featured?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProductPayload) =>
      api.post<{ data: Product }>("/admin/products", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: Partial<ProductPayload> & { id: number }) =>
      api.put<{ data: Product }>(`/admin/products/${id}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

/* ------------------------------- Admin: workers ------------------------------- */

export function useWorkers() {
  return useQuery({
    queryKey: ["workers", "all"],
    queryFn: () => api.get<{ data: Worker[] }>("/admin/workers").then((r) => r.data),
  });
}

export interface WorkerPayload {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  avatar_url?: string;
  bio?: string;
  specialties?: string[];
  is_active?: boolean;
  service_ids?: number[];
  schedules?: Omit<WorkerSchedule, "id" | "worker_profile_id">[];
}

export function useCreateWorker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: WorkerPayload) =>
      api.post<{ data: Worker }>("/admin/workers", payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workers"] }),
  });
}

export function useUpdateWorker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: Partial<WorkerPayload> & { id: number }) =>
      api.put<{ data: Worker }>(`/admin/workers/${id}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workers"] }),
  });
}

/** Fails with 409 (code WORKER_HAS_HISTORY) if the worker has appointments or reviews. */
export function useDeleteWorker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/workers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workers"] }),
  });
}
