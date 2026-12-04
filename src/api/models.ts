import type { AxiosResponse } from "axios";
import client from "@/api/client";
import { isMockAuth } from "@/config/env";
import { computeQuote, resolveSelection, toNodes } from "@/domain/pricing";
import type {
  CatalogQuery,
  CheckoutOutcome,
  Contribution,
  ContributionPayload,
  FileLink,
  Model3D,
  MyContribution,
  Paginated,
  PayoutSummary,
  Quote,
  UploadPayload,
} from "@/types/model";

function toAxiosResponse<T>(data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {},
  } as AxiosResponse<T>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildQueryParams(query: CatalogQuery = {}): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.search) params.search = query.search;
  if (query.tags?.length) params.tags = query.tags.join(",");
  if (query.sort) params.sort = query.sort;
  if (query.page !== undefined) params.page = String(query.page);
  if (query.pageSize !== undefined) params.pageSize = String(query.pageSize);
  return params;
}

/* ------------------------------------------------------------------ mock backend */

/**
 * Mock catalog seeds (CC0 fixtures served from public/models/).
 * Sources: KhronosGroup glTF-Sample-Models — Duck and Fox, CC0 1.0 Universal.
 */
const KHRONOS = { id: "u-khronos", username: "khronos" };
const COLORIST = { id: "u-colorist", username: "colorist" };
const TS = "2024-01-01T00:00:00.000Z";

const layer = (c: Partial<Contribution> & Pick<Contribution, "id" | "modelId" | "stage" | "title" | "priceCents">): Contribution => ({
  fileFormat: "glb",
  viewer: "three",
  status: "published",
  parentIds: [],
  author: KHRONOS,
  createdAt: TS,
  ...c,
});

const MOCK_CONTRIBUTIONS: Contribution[] = [
  layer({ id: "duck", modelId: "duck", stage: "model", title: "Rubber Duck", priceCents: 0, fileSizeBytes: 120484 }),
  layer({ id: "fox", modelId: "fox", stage: "model", title: "Fox base model", priceCents: 50, fileSizeBytes: 162852 }),
  layer({ id: "fox-autumn", modelId: "fox", stage: "texturing", title: "Autumn palette", priceCents: 25, parentIds: ["fox"], author: COLORIST }),
  layer({ id: "fox-painted", modelId: "fox", stage: "texturing", title: "Hand-painted (polished)", priceCents: 75, parentIds: ["fox"] }),
  layer({ id: "fox-rig", modelId: "fox", stage: "rigging", title: "Game-ready rig", priceCents: 100, parentIds: ["fox-autumn"], author: COLORIST }),
];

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
    author: KHRONOS,
    createdAt: TS,
    updatedAt: TS,
    contributionCount: 1,
  },
  {
    id: "fox",
    name: "Low-poly Fox",
    description: "Animated Khronos sample fox. A base model, two competing texturings and a rig.",
    fileFormat: "glb",
    fileSizeBytes: 162852,
    priceCents: 50,
    currency: "EUR",
    license: "commercial",
    tags: ["sample", "fox", "animal", "cc0"],
    author: KHRONOS,
    createdAt: TS,
    updatedAt: TS,
    contributionCount: 4,
  },
];

/** Mock-only fixtures: in real mode the file URL comes from the entitled link endpoints. */
const MOCK_FILES: Record<string, string> = { duck: "/models/Duck.glb" };
const mockFile = (id: string) => MOCK_FILES[id] ?? (id.startsWith("fox") ? "/models/Fox.glb" : undefined);
const mockOwned = new Set<string>();
const MOCK_FEE = { percent: 10, minCents: 30 };

const mockOwnedSet = (ids: string[]) =>
  new Set(ids.filter((id) => mockOwned.has(id) || MOCK_CONTRIBUTIONS.find((c) => c.id === id)?.priceCents === 0));

async function mockListModels(query: CatalogQuery = {}): Promise<Paginated<Model3D>> {
  await sleep(250);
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

/* ------------------------------------------------------------------ catalog */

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
    await sleep(250);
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
    const contributions = MOCK_CONTRIBUTIONS.filter((c) => c.modelId === id);
    const owned = mockOwnedSet(contributions.map((c) => c.id));
    return toAxiosResponse({
      ...model,
      contributions: contributions.map((c) => ({ ...c, owned: owned.has(c.id) })),
    });
  }
  return client.get<Model3D>(`/models/${id}`, { signal });
}

/* ------------------------------------------------------------------ buying */

/** Prices a selection. Includes everything the chosen options are built on; owned parts are free. */
export async function quoteSelection(modelId: string, contributionIds: string[]): Promise<Quote> {
  if (isMockAuth()) {
    const all = MOCK_CONTRIBUTIONS.filter((c) => c.modelId === modelId);
    const ids = resolveSelection(toNodes(all), contributionIds);
    return computeQuote(toNodes(all), ids, mockOwnedSet(ids), "EUR", MOCK_FEE);
  }
  const res = await client.post<Quote>(`/models/${modelId}/quote`, { contributionIds });
  return res.data;
}

/** Creates the order. `pending` carries the hosted payment page URL to redirect to. */
export async function checkout(modelId: string, contributionIds: string[]): Promise<CheckoutOutcome> {
  if (isMockAuth()) {
    const all = MOCK_CONTRIBUTIONS.filter((c) => c.modelId === modelId);
    resolveSelection(toNodes(all), contributionIds).forEach((id) => mockOwned.add(id));
    return { status: "paid" };
  }
  const res = await client.post<CheckoutOutcome>(`/models/${modelId}/checkout`, { contributionIds });
  return res.data;
}

/**
 * Entitled, unguessable, short-lived link to a file. `kind: "view"` is for the 3D viewer
 * (reusable for a few minutes); `"download"` is single-use and counted against a daily quota.
 */
export async function fileLink(contributionId: string, kind: "view" | "download"): Promise<FileLink> {
  if (isMockAuth()) {
    await sleep(100);
    const url = mockFile(contributionId);
    if (!url) throw new Error("Not found.");
    return { url, format: "glb", viewer: "three", expiresInSeconds: 60 };
  }
  const res = await client.post<FileLink>(`/contributions/${contributionId}/${kind}-link`);
  return res.data;
}

/** Starts a browser download. The server answers with Content-Disposition: attachment, so the page stays put. */
export async function downloadContribution(contributionId: string): Promise<void> {
  const link = await fileLink(contributionId, "download");
  window.location.assign(link.url);
}

/* ------------------------------------------------------------------ uploads */

type Progress = (percent: number) => void;

function appendFile(form: FormData, payload: { file: File; preview?: File | undefined }): void {
  form.append("file", payload.file);
  if (payload.preview) form.append("preview", payload.preview);
}

const uploadConfig = (onProgress?: Progress) => ({
  // Large files over slow links: the shared 10s timeout is far too short.
  timeout: 5 * 60 * 1000,
  onUploadProgress: (e: { loaded: number; total?: number }) => {
    if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
  },
});

/** New asset: the file becomes its base model. Goes through moderation before it is listed. */
export async function createModel(payload: UploadPayload, onProgress?: Progress): Promise<Model3D> {
  if (isMockAuth()) {
    await sleep(400);
    onProgress?.(100);
    return { ...MOCK_MODELS[0]!, id: "mock-new", name: payload.name };
  }
  const form = new FormData();
  form.append("name", payload.name);
  if (payload.description) form.append("description", payload.description);
  form.append("priceCents", String(payload.priceCents));
  form.append("currency", payload.currency);
  form.append("license", payload.license);
  form.append("tags", JSON.stringify(payload.tags));
  appendFile(form, payload);
  const res = await client.post<Model3D>("/models", form, uploadConfig(onProgress));
  return res.data;
}

/** Adds work on top of (or next to) existing work of someone else's asset, or your own. */
export async function addContribution(
  modelId: string,
  payload: ContributionPayload,
  onProgress?: Progress,
): Promise<Contribution> {
  if (isMockAuth()) {
    await sleep(400);
    onProgress?.(100);
    return layer({ id: "mock-new", modelId, stage: payload.stage, title: payload.title, priceCents: payload.priceCents, status: "pending", parentIds: payload.parentIds });
  }
  const form = new FormData();
  form.append("stage", payload.stage);
  form.append("title", payload.title);
  if (payload.description) form.append("description", payload.description);
  form.append("priceCents", String(payload.priceCents));
  form.append("parentIds", JSON.stringify(payload.parentIds));
  appendFile(form, payload);
  const res = await client.post<Contribution>(`/models/${modelId}/contributions`, form, uploadConfig(onProgress));
  return res.data;
}

export async function myContributions(): Promise<MyContribution[]> {
  if (isMockAuth()) return [];
  const res = await client.get<{ items: MyContribution[] }>("/me/contributions");
  return res.data.items;
}

/* ------------------------------------------------------------------ artist payouts */

export async function payoutSummary(): Promise<PayoutSummary> {
  if (isMockAuth()) return { connected: false, payoutsEnabled: false, pendingCents: 0, paidCents: 0, currency: "EUR" };
  const res = await client.get<PayoutSummary>("/artist/payouts");
  return res.data;
}

/** Hosted payout setup page (Stripe). Earnings wait until it is completed. */
export async function startPayoutOnboarding(): Promise<string> {
  if (isMockAuth()) return window.location.href;
  const res = await client.post<{ url: string }>("/artist/payouts/onboarding");
  return res.data.url;
}

/* ------------------------------------------------------------------ moderation */

export async function pendingModels(): Promise<Model3D[]> {
  if (isMockAuth()) return [];
  const res = await client.get<{ items: Model3D[] }>("/moderation/queue");
  return res.data.items;
}

export async function pendingContributions(): Promise<(Contribution & { modelName: string })[]> {
  if (isMockAuth()) return [];
  const res = await client.get<{ items: (Contribution & { modelName: string })[] }>("/moderation/contributions");
  return res.data.items;
}

export async function decideModel(id: string, decision: "approve" | "reject"): Promise<void> {
  if (isMockAuth()) return;
  await client.post(`/moderation/${id}/${decision}`, {});
}

export async function decideContribution(id: string, decision: "approve" | "reject"): Promise<void> {
  if (isMockAuth()) return;
  await client.post(`/moderation/contributions/${id}/${decision}`, {});
}
