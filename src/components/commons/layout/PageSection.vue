<script setup lang="ts">
withDefaults(
  defineProps<{ title: string; subtitle?: string; maxWidth?: string }>(),
  { subtitle: undefined, maxWidth: "max-w-4xl" },
);
</script>

<template>
  <main :class="['mx-auto w-full p-8', maxWidth]">
    <h1 class="text-2xl font-bold">{{ title }}</h1>
    <p v-if="subtitle" class="mt-2 text-gray-600">{{ subtitle }}</p>
    <div class="mt-4">
      <slot />
    </div>
  </main>
</template>
