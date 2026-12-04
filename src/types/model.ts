/**
 * Catalog domain types shared by browse, product, checkout and artist flows.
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
  /** Format of the base model (see FORMATS in world/formats.ts). */
  fileFormat: string;
  fileSizeBytes?: number;
  /** Price of the base model, i.e. the "from" price: options on top are priced individually. */
  priceCents: number;
  currency: string; // ISO 4217, e.g. "EUR"
  license: ModelLicense;
  tags: string[];
  author: ModelAuthor;
  createdAt: string;
  updatedAt: string;
  contributionCount?: number;
  /** Detail view only: every layer and alternative of this asset. */
  contributions?: Contribution[];
}

/** Production stages, in pipeline order. */
export const STAGES = [
  "model",
  "detailing",
  "retopology",
  "uv_mapping",
  "unwrapping",
  "texturing",
  "rigging",
  "animation",
  "lighting",
  "rendering",
  "other",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  model: "Base model",
  detailing: "Detailing",
  retopology: "Retopology",
  uv_mapping: "UV mapping",
  unwrapping: "Unwrapping",
  texturing: "Texturing",
  rigging: "Rigging",
  animation: "Animation",
  lighting: "Lighting / environment",
  rendering: "Rendering",
  other: "Other",
};

export type ReviewStatus = "draft" | "pending" | "published" | "rejected";

/** One artist's work at one stage, built on `parentIds` (alternatives share the same parent). */
export interface Contribution {
  id: string;
  modelId: string;
  stage: Stage;
  title: string;
  description?: string;
  priceCents: number;
  fileFormat: string;
  viewer: "three" | "image" | "none";
  fileSizeBytes?: number;
  previewUrl?: string;
  status: ReviewStatus;
  parentIds: string[];
  author: ModelAuthor;
  createdAt: string;
  /** Signed-in viewers: they can already view/download this file. */
  owned?: boolean;
}

export interface QuoteLine {
  contributionId: string;
  priceCents: number;
  authorId: string;
  owned: boolean;
  chargedCents: number;
}

export interface Quote {
  currency: string;
  lines: QuoteLine[];
  subtotalCents: number;
  platformFeeCents: number;
  totalCents: number;
}

export interface CheckoutOutcome {
  status: "owned" | "paid" | "pending";
  purchaseId?: string;
  url?: string;
}

export interface PayoutSummary {
  connected: boolean;
  payoutsEnabled: boolean;
  pendingCents: number;
  paidCents: number;
  currency: string;
}

export interface MyContribution extends Contribution {
  modelName: string;
  sales: number;
}

export interface FileLink {
  url: string;
  format: string;
  viewer: "three" | "image" | "none";
  expiresInSeconds: number;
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

/** A layer on top of (or an alternative next to) existing work. */
export interface ContributionPayload {
  stage: Stage;
  title: string;
  description?: string;
  file: File;
  preview?: File;
  priceCents: number;
  parentIds: string[];
}

/** New asset: becomes the base model (stage "model"). */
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
