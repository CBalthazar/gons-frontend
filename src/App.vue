<script setup lang="ts">
import { computed, defineAsyncComponent } from "vue";
import { useRoute } from "vue-router";

const layouts = {
  DefaultLayout: defineAsyncComponent(
    () => import("./layouts/DefaultLayout.vue"),
  ),
  AuthLayout: defineAsyncComponent(() => import("./layouts/AuthLayout.vue")),
  WorldLayout: defineAsyncComponent(() => import("./layouts/WorldLayout.vue")),
};

const route = useRoute();
const layout = computed(() => {
  const layoutName = (route.meta.layout || "DefaultLayout") as keyof typeof layouts;
  return layouts[layoutName];
});
</script>

<template>
  <component :is="layout">
    <router-view />
  </component>
</template>

<style scoped></style>
