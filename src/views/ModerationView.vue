<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
  decideContribution,
  decideModel,
  pendingContributions,
  pendingModels,
} from "@/api/models";
import { formatPrice } from "@/domain/pricing";
import { formatLabel } from "@/world/formats";
import { STAGE_LABELS, type Contribution, type Model3D } from "@/types/model";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";

const models = ref<Model3D[]>([]);
const layers = ref<(Contribution & { modelName: string })[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  try {
    [models.value, layers.value] = await Promise.all([pendingModels(), pendingContributions()]);
  } catch {
    error.value = "Could not load the queue.";
  } finally {
    loading.value = false;
  }
}

async function decide(kind: "model" | "layer", id: string, decision: "approve" | "reject"): Promise<void> {
  error.value = null;
  try {
    await (kind === "model" ? decideModel(id, decision) : decideContribution(id, decision));
    await load();
  } catch (e) {
    const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
    error.value = msg ?? "Decision failed.";
  }
}

onMounted(load);
</script>

<template>
  <PageSection title="Moderation queue" subtitle="Review new assets and the work artists add to them. Restricted to moderators and admins.">
    <AppSpinner v-if="loading" label="Loading…" />
    <template v-else>
      <p v-if="error" role="alert" class="mb-3 text-sm text-red-600">{{ error }}</p>

      <section class="mb-8" aria-label="New assets">
        <h2 class="mb-2 text-lg font-semibold">New assets ({{ models.length }})</h2>
        <p v-if="!models.length" class="text-sm text-gray-600">Nothing to review.</p>
        <ul class="flex flex-col gap-2">
          <li v-for="m in models" :key="m.id" class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 p-3 text-sm">
            <span>
              <strong>{{ m.name }}</strong> by {{ m.author.username }} · {{ formatLabel(m.fileFormat) }} ·
              {{ formatPrice(m.priceCents, m.currency) }}
            </span>
            <span class="flex gap-2">
              <AppButton variant="primary" @click="decide('model', m.id, 'approve')">Approve</AppButton>
              <AppButton @click="decide('model', m.id, 'reject')">Reject</AppButton>
            </span>
          </li>
        </ul>
      </section>

      <section aria-label="Layers and alternatives">
        <h2 class="mb-2 text-lg font-semibold">Layers and alternatives ({{ layers.length }})</h2>
        <p v-if="!layers.length" class="text-sm text-gray-600">Nothing to review.</p>
        <ul class="flex flex-col gap-2">
          <li v-for="c in layers" :key="c.id" class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 p-3 text-sm">
            <span>
              <strong>{{ c.title }}</strong> · {{ STAGE_LABELS[c.stage] }} on {{ c.modelName }} by
              {{ c.author.username }} · {{ formatLabel(c.fileFormat) }} · {{ formatPrice(c.priceCents, "EUR") }}
            </span>
            <span class="flex gap-2">
              <AppButton variant="primary" @click="decide('layer', c.id, 'approve')">Approve</AppButton>
              <AppButton @click="decide('layer', c.id, 'reject')">Reject</AppButton>
            </span>
          </li>
        </ul>
      </section>
    </template>
  </PageSection>
</template>
