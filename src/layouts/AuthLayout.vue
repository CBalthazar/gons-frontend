<script setup lang="ts">
import BrandLogo from "@/components/commons/brand/BrandLogo.vue";
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 p-4">
    <BrandLogo />
    <slot />
  </div>
</template>
