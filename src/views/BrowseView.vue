<script setup lang="ts">
import { ref, watch } from "vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import CardComponent from "@/components/commons/cards/CardComponent.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import { useCatalog } from "@/composables/useCatalog";
import type { CatalogQuery } from "@/types/model";
import { useRoute } from "vue-router";

const route = useRoute();

const firstString = (v: unknown): string => {
  const val = Array.isArray(v) ? v[0] : v;
  return typeof val === "string" ? val : "";
};

// The navbar search input owns the "search" query param; this view only reads it.
const query = ref<CatalogQuery>({
  sort: "trending",
  pageSize: 20,
  search: firstString(route.query.search).trim() || undefined,
});

watch(
  () => firstString(route.query.search).trim(),
  (value) => {
    query.value = { ...query.value, search: value || undefined };
  },
);

const { items, loading } = useCatalog(query);
</script>

<template>
  <PageSection
    title="Browse models"
    subtitle="Public catalog — buying/downloading requires login (enforced at checkout)."
  >
    <AppSpinner v-if="loading" label="Loading catalog…" />
    <div
      v-else-if="items.length > 0"
      class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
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
