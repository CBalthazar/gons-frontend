<script setup lang="ts">
withDefaults(defineProps<{ label?: string; size?: string }>(), {
  label: "Loading…",
  size: "size-8",
});
</script>

<template>
  <output class="flex flex-col items-center justify-center gap-3 p-8">
    <span
      aria-hidden="true"
      :class="[
        'animate-spin rounded-full border-2 border-gray-300 border-t-primary-color',
        size,
      ]"
    />
    <span class="text-sm text-gray-600">{{ label }}</span>
  </output>
</template>
