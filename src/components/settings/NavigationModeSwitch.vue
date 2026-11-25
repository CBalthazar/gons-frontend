<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import { usePreferencesStore, type NavigationMode } from "@/stores/preferences";

const props = withDefaults(defineProps<{ compact?: boolean }>(), {
  compact: false,
});

const prefs = usePreferencesStore();
const { navigationMode } = storeToRefs(prefs);
const router = useRouter();

const options: Array<{ value: NavigationMode; label: string; short: string }> =
  [
    { value: "marketplace", label: "Marketplace", short: "Market" },
    { value: "world", label: "3D World", short: "3D" },
  ];

const activeLabel = computed(
  () =>
    options.find((o) => o.value === navigationMode.value)?.label ??
    "Marketplace",
);

async function select(mode: NavigationMode): Promise<void> {
  if (mode === navigationMode.value) return;
  prefs.setMode(mode);
  // Transient flag: lets the router sync the URL without hijacking deep links.
  await router.push(mode === "world" ? "/world?from=toggle" : "/?from=toggle");
}
</script>

<template>
  <optgroup
    role="group"
    :aria-label="'Navigation mode, current: ' + activeLabel"
    class="flex items-center rounded-full border border-gray-300 bg-gray-100 p-0.5"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-pressed="navigationMode === option.value"
      :title="option.label"
      :class="[
        'rounded-full text-sm font-medium transition',
        props.compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5',
        navigationMode === option.value
          ? 'bg-primary-color text-white shadow'
          : 'text-gray-600 hover:text-gray-900',
      ]"
      @click="select(option.value)"
    >
      {{ props.compact ? option.short : option.label }}
    </button>
  </optgroup>
</template>
