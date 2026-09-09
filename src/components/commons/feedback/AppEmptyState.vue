<script setup lang="ts">
defineProps<{ title: string; message?: string }>();
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 p-8 text-center">
    <p class="text-lg font-semibold">{{ title }}</p>
    <p v-if="message" class="text-sm text-gray-600">{{ message }}</p>
    <div v-if="$slots.actions" class="mt-2 flex gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
