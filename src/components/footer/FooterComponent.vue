<script setup lang="ts">
import { RouterLink } from "vue-router";
import BrandLogo from "@/components/commons/brand/BrandLogo.vue";
</script>

<template>
  <footer class="border-t border-gray-300 px-4 py-6">
    <div
      class="mx-auto flex max-w-4xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <BrandLogo compact />
      <nav class="flex gap-4 text-sm text-gray-600">
        <RouterLink to="/browse" class="hover:underline">Browse</RouterLink>
        <RouterLink to="/about" class="hover:underline">About</RouterLink>
      </nav>
      <p class="text-sm text-gray-500">GONS — 3D models marketplace</p>
    </div>
  </footer>
</template>
