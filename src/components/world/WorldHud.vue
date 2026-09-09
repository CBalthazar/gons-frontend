<script setup lang="ts">
import { RouterLink } from "vue-router";

defineProps<{ hintText: string }>();

const emit = defineEmits<{ reset: [] }>();
</script>

<template>
  <div
    class="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-xs text-gray-700 shadow"
  >
    <span class="size-2 rounded-full bg-secondary-color" aria-hidden="true" />
    Empty showroom — catalog stands coming soon
  </div>

  <div class="absolute top-3 right-3 flex items-center gap-2">
    <button
      type="button"
      class="rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-gray-700 shadow hover:bg-white"
      @click="emit('reset')"
    >
      Reset view
    </button>
    <RouterLink
      to="/browse"
      class="rounded-full bg-white/85 px-3 py-1.5 text-xs font-medium text-gray-700 shadow hover:bg-white"
    >
      Browse marketplace
    </RouterLink>
  </div>

  <p
    class="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full bg-black/50 px-4 py-1.5 text-xs whitespace-nowrap text-white sm:block"
  >
    {{ hintText }}
  </p>
</template>
