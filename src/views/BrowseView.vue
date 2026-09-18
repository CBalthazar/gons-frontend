<script setup lang="ts">
import { ref, watch } from "vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import CardComponent from "@/components/commons/cards/CardComponent.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import { useCatalog } from "@/composables/useCatalog";
import type { CatalogQuery } from "@/types/model";

const search = ref("");
const query = ref<CatalogQuery>({ sort: "trending", pageSize: 20 });
const { items, loading } = useCatalog(query);

let debounce: ReturnType<typeof setTimeout> | null = null;
watch(search, (value) => {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => {
    query.value = { ...query.value, search: value.trim() || undefined };
  }, 300);
});
</script>

<template>
  <PageSection
    title="Browse models"
    subtitle="Public catalog — buying/downloading requires login (enforced at checkout)."
  >
    <input
      v-model="search"
      type="search"
      placeholder="Search models…"
      aria-label="Search models"
      class="mb-4 w-full max-w-md rounded border px-3 py-2"
    />
    <AppSpinner v-if="loading" label="Loading catalog…" />
    <div v-else-if="items.length > 0" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <CardComponent
        v-for="model in items"
        :key="model.id"
        :name="model.name"
        :description="model.description"
        :to="`/models/${model.id}`"
      />
    </div>
    <AppEmptyState
      v-else
      title="No models found"
      message="Try a different search — new uploads arrive regularly."
    />
  </PageSection>
</template>
