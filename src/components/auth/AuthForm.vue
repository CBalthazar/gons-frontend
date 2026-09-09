<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>();
</script>

<template>
  <section class="mx-auto w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
    <h1 class="text-2xl font-bold">{{ title }}</h1>
    <p v-if="subtitle" class="mt-1 text-sm text-gray-600">{{ subtitle }}</p>
    <div class="mt-6">
      <slot />
    </div>
    <div v-if="$slots.footer" class="mt-4 text-center text-sm text-gray-600">
      <slot name="footer" />
    </div>
  </section>
</template>
