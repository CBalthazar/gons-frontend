import type { AxiosResponse } from "axios";
import client from "@/api/client";
import { isMockAuth } from "@/config/env";
import type { CatalogQuery, Model3D, Paginated } from "@/types/model";

function toAxiosResponse<T>(data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {},
  } as AxiosResponse<T>;
}

function buildQueryParams(query: CatalogQuery = {}): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.search) params.search = query.search;
  if (query.tags?.length) params.tags = query.tags.join(",");
  if (query.sort) params.sort = query.sort;
  if (query.page !== undefined) params.page = String(query.page);
  if (query.pageSize !== undefined) params.pageSize = String(query.pageSize);
  return params;
}

/**
 * Mock catalog seeds (CC0 fixtures served from public/models/).
 * Sources: KhronosGroup glTF-Sample-Models — Duck and Fox, CC0 1.0 Universal.
 */
const MOCK_MODELS: Model3D[] = [
  {
    id: "duck",
    name: "Rubber Duck",
    description: "The classic Khronos sample model. Perfect for testing materials.",
    fileFormat: "glb",
    fileSizeBytes: 120484,
    priceCents: 0,
    currency: "EUR",
    license: "personal",
    tags: ["sample", "duck", "cc0"],
    author: { id: "u-khronos", username: "khronos" },
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "fox",
    name: "Low-poly Fox",
    description: "Animated Khronos sample fox (animations not played in v1).",
    fileFormat: "glb",
    fileSizeBytes: 162852,
    priceCents: 499,
    currency: "EUR",
    license: "commercial",
    tags: ["sample", "fox", "animal", "cc0"],
    author: { id: "u-khronos", username: "khronos" },
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
];

/** Mock-only fixtures: in real mode the file URL comes from the entitled /view and /download endpoints. */
const MOCK_FILES: Record<string, string> = { duck: "/models/Duck.glb", fox: "/models/Fox.glb" };

async function mockListModels(query: CatalogQuery = {}): Promise<Paginated<Model3D>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  let items = MOCK_MODELS;
  if (query.search) {
    const needle = query.search.toLowerCase();
    items = items.filter(
      (m) =>
        m.name.toLowerCase().includes(needle) ||
        m.description?.toLowerCase().includes(needle) ||
        m.tags.some((t) => t.includes(needle)),
    );
  }
  return {
    items,
    total: items.length,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  };
}

export async function listModels(
  query: CatalogQuery = {},
  signal?: AbortSignal,
): Promise<AxiosResponse<Paginated<Model3D>>> {
  if (isMockAuth()) {
    return toAxiosResponse(await mockListModels(query));
  }
  return client.get<Paginated<Model3D>>("/models", {
    params: buildQueryParams(query),
    signal,
  });
}

export async function getModel(
  id: string,
  signal?: AbortSignal,
): Promise<AxiosResponse<Model3D>> {
  if (isMockAuth()) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const model = MOCK_MODELS.find((m) => m.id === id);
    if (!model) {
      throw {
        response: { status: 404, data: { message: "Model not found." } },
        message: "Model not found.",
      };
    }
    return toAxiosResponse(model);
  }
  return client.get<Model3D>(`/models/${id}`, { signal });
}

/**
 * Auth-gated download: the backend requires ownership (purchase, authorship or
 * staff) and returns a short-lived signed URL ({ url }, 60s).
 */
export async function downloadModelUrl(id: string): Promise<string> {
  if (isMockAuth()) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const url = MOCK_FILES[id];
    if (!url) throw new Error("Model not found.");
    return url;
  }
  const res = await client.get<{ url: string }>(`/models/${id}/download`);
  return res.data.url;
}

/** Short-lived URL of the GLB for the 3D viewer; 403 when the model is paid and not owned. */
export async function viewModelUrl(id: string): Promise<string> {
  if (isMockAuth()) {
    const url = MOCK_FILES[id];
    if (!url) throw new Error("Model not found.");
    return url;
  }
  const res = await client.get<{ url: string }>(`/models/${id}/view`);
  return res.data.url;
}

/** Simulated purchase (idempotent): grants download access. */
export async function purchaseModel(id: string): Promise<void> {
  if (isMockAuth()) return;
  await client.post(`/models/${id}/purchase`);
}
