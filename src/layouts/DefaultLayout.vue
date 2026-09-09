<script setup lang="ts">
import HeaderComponent from "@/components/header/HeaderComponent.vue";
import FooterComponent from "@/components/footer/FooterComponent.vue";
</script>

<template>
  <HeaderComponent />
  <main>
    <slot />
  </main>
  <FooterComponent />
</template>
