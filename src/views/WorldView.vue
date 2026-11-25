<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useWorldSessionStore } from "@/stores/worldSession";
import { isWebGLAvailable } from "@/world/supportsWebGL";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

// Lazy by design: three.js stays out of the initial bundle and is only
// fetched when the world is visited (or warmed up in the background).
const WorldScene = defineAsyncComponent(
  () => import("@/components/world/WorldScene.vue"),
);

const session = useWorldSessionStore();
const route = useRoute();

const showFallback = computed(() => session.worldStatus === "unsupported");

onMounted(() => {
  if (!isWebGLAvailable()) {
    session.setWorldStatus("unsupported");
    return;
  }
  if (session.worldStatus === "idle") session.setWorldStatus("loading");
  // route.query; // from=toggle is handled by the router guard; nothing to do here.
});
</script>

<template>
  <div class="absolute inset-0">
    <div
      v-if="showFallback"
      class="flex h-full items-center justify-center p-8"
    >
      <AppEmptyState
        title="3D world not supported"
        message="Your browser or device cannot run WebGL. You can keep using the classic marketplace."
      >
        <template #actions>
          <AppButton to="/browse">Back to marketplace</AppButton>
        </template>
      </AppEmptyState>
    </div>
    <Suspense v-else>
      <WorldScene />
      <template #fallback>
        <AppSpinner label="Preparing 3D world…" />
      </template>
    </Suspense>
  </div>
</template>
