import { isRef, onUnmounted, ref, watch, type Ref } from "vue";
import axios from "axios";
import { listModels } from "@/api/models";
import type { CatalogQuery, Model3D, Paginated } from "@/types/model";

export interface UseCatalogResult {
  items: Ref<Model3D[]>;
  total: Ref<number>;
  loading: Ref<boolean>;
  error: Ref<string | null>;
  refetch: () => Promise<void>;
}

/** Typed catalog list with reactive query, cancellation and refetch. */
export function useCatalog(query: CatalogQuery | Ref<CatalogQuery> = {}): UseCatalogResult {
  const items = ref<Model3D[]>([]);
  const total = ref(0);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let controller: AbortController | null = null;

  const resolveQuery = (): CatalogQuery => (isRef(query) ? query.value : query);

  async function fetchCatalog(): Promise<void> {
    controller?.abort();
    controller = new AbortController();
    loading.value = true;
    error.value = null;
    try {
      const res: { data: Paginated<Model3D> } = await listModels(
        resolveQuery(),
        controller.signal,
      );
      items.value = res.data.items;
      total.value = res.data.total;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (axios.isAxiosError(e) && e.code === "ERR_CANCELED") return;
      error.value = "Failed to load the catalog.";
      items.value = [];
      total.value = 0;
    } finally {
      loading.value = false;
    }
  }

  if (isRef(query)) {
    watch(query, () => void fetchCatalog(), { deep: true });
  }
  void fetchCatalog();

  onUnmounted(() => controller?.abort());

  return { items, total, loading, error, refetch: fetchCatalog };
}
