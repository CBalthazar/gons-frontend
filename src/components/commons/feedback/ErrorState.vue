<script setup lang="ts">
import AppButton from "@/components/commons/buttons/AppButton.vue";

defineProps<{ code: string; title: string; message: string }>();
</script>

<template>
  <main class="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 p-8 text-center">
    <p class="text-6xl font-bold text-gray-300">{{ code }}</p>
    <h1 class="text-2xl font-semibold">{{ title }}</h1>
    <p class="text-gray-600">{{ message }}</p>
    <AppButton to="/">Back to home</AppButton>
  </main>
</template>
