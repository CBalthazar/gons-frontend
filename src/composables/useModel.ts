import { isRef, onUnmounted, ref, watch, type Ref } from "vue";
import axios from "axios";
import { getModel } from "@/api/models";
import type { Model3D } from "@/types/model";

function extractMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  const maybe = err as { response?: { data?: { message?: string } } };
  if (maybe?.response?.data?.message) return maybe.response.data.message as string;
  return "Failed to load the model.";
}

export interface UseModelResult {
  data: Ref<Model3D | null>;
  loading: Ref<boolean>;
  error: Ref<string | null>;
  refetch: () => Promise<void>;
}

/** Typed single-model fetch with id tracking and request cancellation. */
export function useModel(id: string | Ref<string>): UseModelResult {
  const data = ref<Model3D | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let controller: AbortController | null = null;

  const resolveId = () => (isRef(id) ? id.value : id);

  async function fetchModel(): Promise<void> {
    controller?.abort();
    controller = new AbortController();
    loading.value = true;
    error.value = null;
    try {
      const res = await getModel(resolveId(), controller.signal);
      data.value = res.data;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      if (axios.isAxiosError(e) && e.code === "ERR_CANCELED") return;
      error.value = extractMessage(e);
      data.value = null;
    } finally {
      loading.value = false;
    }
  }

  if (isRef(id)) {
    watch(id, () => void fetchModel());
  }
  void fetchModel();

  onUnmounted(() => controller?.abort());

  return { data, loading, error, refetch: fetchModel };
}
