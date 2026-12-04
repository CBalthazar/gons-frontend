<script setup lang="ts">
import CardComponent from "@/components/commons/cards/CardComponent.vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import { useCatalog } from "@/composables/useCatalog";

const { items, loading } = useCatalog({ sort: "trending", pageSize: 8 });
</script>

<template>
  <PageSection title="Home Page">
    <section id="trendings">
      <h2 class="text-lg font-semibold">Trending models</h2>
      <AppSpinner v-if="loading" label="Loading trending models…" />
      <div v-else-if="items.length > 0" class="flex flex-col gap-2">
        <CardComponent
          v-for="card in items"
          :key="card.id"
          :name="card.name"
          :description="card.description"
          :to="`/models/${card.id}`"
        />
      </div>
      <AppEmptyState
        v-else
        title="No trending models yet"
        message="Check back soon — creators are preparing their uploads."
      />
    </section>
    <section id="featured" class="mt-6">
      <p class="text-gray-600">featured creators</p>
    </section>
  </PageSection>
</template>
