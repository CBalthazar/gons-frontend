<script setup lang="ts">
defineProps<{ label: string; error?: string | null; inputId: string; hint?: string }>();
</script>

<template>
  <div class="flex flex-col gap-1">
    <label :for="inputId" class="text-sm font-medium">{{ label }}</label>
    <slot />
    <p v-if="hint && !error" class="text-xs text-gray-500">{{ hint }}</p>
    <p v-if="error" role="alert" class="text-xs text-red-600">{{ error }}</p>
  </div>
</template>
