<script setup lang="ts">
import { computed } from "vue";
import { canCombine, closure, formatPrice, toNodes } from "@/domain/pricing";
import { formatLabel } from "@/world/formats";
import { STAGES, STAGE_LABELS, type Contribution } from "@/types/model";

const props = defineProps<{
  contributions: Contribution[];
  currency: string;
  /** Ids the buyer picked (everything they are built on is included automatically). */
  modelValue: string[];
}>();
const emit = defineEmits<{ "update:modelValue": [ids: string[]] }>();

const nodes = computed(() => toNodes(props.contributions));
const nodeMap = computed(() => new Map(nodes.value.map((n) => [n.id, n])));
const titleOf = (id: string) => props.contributions.find((c) => c.id === id)?.title ?? "?";

/** Targets plus everything under them. */
const included = computed(() => {
  const out = new Set<string>();
  for (const id of props.modelValue) closure(nodeMap.value, id).forEach((x) => out.add(x));
  return out;
});

const groups = computed(() =>
  STAGES.map((stage) => ({
    stage,
    items: props.contributions.filter((c) => c.stage === stage),
  })).filter((g) => g.items.length > 0),
);

const selectable = (c: Contribution) => c.status === "published";

function toggle(c: Contribution): void {
  if (!selectable(c)) return;
  if (props.modelValue.includes(c.id)) {
    emit("update:modelValue", props.modelValue.filter((id) => id !== c.id));
    return;
  }
  // Picking an alternative of something already chosen swaps it; compatible picks are kept.
  const kept = props.modelValue.filter((t) => canCombine(nodes.value, [c.id], t));
  emit("update:modelValue", [...kept, c.id]);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <section v-for="g in groups" :key="g.stage" :aria-label="STAGE_LABELS[g.stage]">
      <h3 class="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {{ STAGE_LABELS[g.stage] }}
        <span v-if="g.items.length > 1" class="font-normal normal-case text-gray-400">
          · {{ g.items.length }} alternatives, pick one
        </span>
      </h3>
      <ul class="flex flex-col gap-2">
        <li v-for="c in g.items" :key="c.id">
          <button
            type="button"
            class="flex w-full items-start gap-3 rounded-lg border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            :class="[
              included.has(c.id) ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-400',
              !selectable(c) ? 'cursor-not-allowed opacity-60' : '',
            ]"
            :disabled="!selectable(c)"
            :aria-pressed="included.has(c.id)"
            :data-testid="`option-${c.id}`"
            @click="toggle(c)"
          >
            <img
              v-if="c.previewUrl"
              :src="c.previewUrl"
              :alt="c.title"
              class="h-12 w-12 flex-none rounded object-cover"
              loading="lazy"
            />
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center gap-2">
                <span class="font-medium">{{ c.title }}</span>
                <span v-if="c.owned" class="rounded bg-green-100 px-1.5 text-xs text-green-800">Owned</span>
                <span v-if="c.status === 'pending'" class="rounded bg-amber-100 px-1.5 text-xs text-amber-800">
                  Pending review
                </span>
                <span
                  v-else-if="included.has(c.id) && !modelValue.includes(c.id)"
                  class="rounded bg-blue-100 px-1.5 text-xs text-blue-800"
                >
                  Included
                </span>
              </span>
              <span class="block text-xs text-gray-500">
                by {{ c.author.username }} · {{ formatLabel(c.fileFormat) }}
                <template v-if="c.parentIds.length"> · on top of {{ c.parentIds.map(titleOf).join(" + ") }}</template>
              </span>
              <span v-if="c.description" class="mt-1 block text-sm text-gray-600">{{ c.description }}</span>
            </span>
            <span class="flex-none text-sm font-semibold">{{ formatPrice(c.priceCents, currency) }}</span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>
