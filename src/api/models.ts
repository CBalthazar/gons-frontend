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
 * Mock catalog: empty but contract-shaped, so views can build against it
 * today and light up with real data once the backend exists.
 */
async function mockListModels(query: CatalogQuery = {}): Promise<Paginated<Model3D>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return {
    items: [],
    total: 0,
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
    throw {
      response: { status: 404, data: { message: "Model not found." } },
      message: "Model not found.",
    };
  }
  return client.get<Model3D>(`/models/${id}`, { signal });
}
