<script setup lang="ts">
import HeaderComponent from "@/components/header/HeaderComponent.vue";
import FooterComponent from "@/components/footer/FooterComponent.vue";
</script>

<template>
  <HeaderComponent />
  <main class="grow">
    <slot />
  </main>
  <FooterComponent />
</template>

<style>
#app {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}
</style>
