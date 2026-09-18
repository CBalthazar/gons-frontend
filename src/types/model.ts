/**
 * Catalog domain types shared by browse, product, checkout and seller flows.
 * These mirror the future backend contract — keep them in sync with the API.
 */

export interface ModelAuthor {
  id: string;
  username: string;
  avatarUrl?: string;
}

export type ModelLicense = "personal" | "commercial" | "extended";

export interface Model3D {
  id: string;
  name: string;
  description?: string;
  previewUrl?: string;
  /** Direct URL of the renderable GLB file (v1: local fixtures, later CDN). */
  fileUrl: string;
  fileFormat: string; // v1: "glb" only
  fileSizeBytes?: number;
  priceCents: number;
  currency: string; // ISO 4217, e.g. "EUR"
  license: ModelLicense;
  tags: string[];
  author: ModelAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CatalogQuery {
  search?: string;
  tags?: string[];
  sort?: "trending" | "newest" | "price-asc" | "price-desc";
  page?: number;
  pageSize?: number;
}

export interface UploadPayload {
  name: string;
  description?: string;
  file: File;
  preview?: File;
  priceCents: number;
  currency: string;
  license: ModelLicense;
  tags: string[];
}
