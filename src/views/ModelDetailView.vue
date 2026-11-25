<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useModel } from "@/composables/useModel";
import { downloadModelUrl, purchaseModel, viewModelUrl } from "@/api/models";
import { useAuthStore } from "@/stores/auth";
import ModelViewer from "@/components/world/ModelViewer.vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const route = useRoute();
const auth = useAuthStore();
const id = computed(() => route.params.id as string);
const { data, loading, error } = useModel(id);
const triangleCount = ref<number | null>(null);
const downloading = ref(false);
const downloadError = ref<string | null>(null);

// The GLB is private: fetch a short-lived URL for entitled viewers only.
const viewUrl = ref<string | null>(null);
watch(
  () => [data.value?.id, auth.isAuthenticated] as const,
  async ([modelId, authed]) => {
    viewUrl.value = null;
    if (!modelId || !authed) return;
    try {
      viewUrl.value = await viewModelUrl(modelId);
    } catch {
      viewUrl.value = null; // 403: paid model not owned -> preview image only
    }
  },
  { immediate: true },
);

async function onDownload(): Promise<void> {
  if (!data.value) return;
  downloading.value = true;
  downloadError.value = null;
  try {
    await purchaseModel(data.value.id); // simulated, idempotent: no payment provider yet
    // Short-lived signed URL (60s): the browser, not the SPA, follows it.
    window.location.href = await downloadModelUrl(data.value.id);
  } catch {
    downloadError.value = "Download failed. Please try again.";
  } finally {
    downloading.value = false;
  }
}

function formatPrice(cents: number, currency: string): string {
  if (cents === 0) return "Free";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(cents / 100);
}
</script>

<template>
  <PageSection :title="data?.name ?? 'Model details'">
    <AppSpinner v-if="loading" label="Loading model…" />
    <AppEmptyState
      v-else-if="error || !data"
      title="Model not found"
      :message="error ?? 'This model does not exist.'"
    >
      <template #actions>
        <AppButton to="/browse">Back to browse</AppButton>
      </template>
    </AppEmptyState>
    <div v-else class="grid gap-6 md:grid-cols-[2fr_1fr]">
      <div class="h-[50vh] min-h-72 overflow-hidden rounded-lg border border-gray-200 md:h-[60vh]">
        <ModelViewer
          v-if="viewUrl"
          :src="viewUrl"
          @loaded="triangleCount = $event.triangleCount"
        />
        <div v-else class="flex h-full flex-col items-center justify-center gap-2 bg-gray-50 p-4 text-center">
          <img
            v-if="data.previewUrl"
            :src="data.previewUrl"
            :alt="data.name"
            class="max-h-full max-w-full object-contain"
          />
          <p class="text-sm text-gray-600">
            {{ auth.isAuthenticated ? "Get this model to unlock the 3D viewer." : "Log in to view this model in 3D." }}
          </p>
        </div>
      </div>
      <aside class="flex flex-col gap-3">
        <p v-if="data.description" class="text-gray-600">{{ data.description }}</p>
        <p class="text-2xl font-bold">{{ formatPrice(data.priceCents, data.currency) }}</p>
        <dl class="flex flex-col gap-1 text-sm">
          <div class="flex gap-2">
            <dt class="font-medium">Author:</dt>
            <dd>{{ data.author.username }}</dd>
          </div>
          <div class="flex gap-2">
            <dt class="font-medium">License:</dt>
            <dd>{{ data.license }}</dd>
          </div>
          <div class="flex gap-2">
            <dt class="font-medium">Format:</dt>
            <dd>{{ data.fileFormat.toUpperCase() }}</dd>
          </div>
          <div v-if="triangleCount !== null" class="flex gap-2">
            <dt class="font-medium">Polygons:</dt>
            <dd>{{ triangleCount.toLocaleString() }} triangles</dd>
          </div>
        </dl>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="tag in data.tags"
            :key="tag"
            class="rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
          >
            {{ tag }}
          </span>
        </div>
        <div class="mt-2 flex flex-col gap-2">
          <AppButton
            v-if="auth.isAuthenticated"
            variant="primary"
            :loading="downloading"
            @click="onDownload"
          >
            {{ data.priceCents === 0 ? 'Get & download' : 'Buy & download' }}
          </AppButton>
          <AppButton v-else to="/login" variant="primary">Log in to get this model</AppButton>
          <p v-if="downloadError" role="alert" class="text-sm text-red-600">
            {{ downloadError }}
          </p>
          <p class="text-xs text-gray-500">Checkout with licenses coming soon.</p>
        </div>
      </aside>
    </div>
  </PageSection>
</template>
