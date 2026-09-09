<script setup lang="ts">
import { RouterLink } from "vue-router";

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
</script>

<template>
  <RouterLink to="/" class="flex items-center gap-2" aria-label="GONS home">
    <span
      aria-hidden="true"
      class="flex size-8 items-center justify-center rounded-lg bg-primary-color font-bold text-white"
    >
      G
    </span>
    <span v-if="!compact" class="text-2xl font-semibold">GONS</span>
  </RouterLink>
</template>
