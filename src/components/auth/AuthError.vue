<script setup lang="ts">
defineProps<{ message: string | null }>();
</script>

<template>
  <p v-if="message" role="alert" class="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
    {{ message }}
  </p>
</template>
