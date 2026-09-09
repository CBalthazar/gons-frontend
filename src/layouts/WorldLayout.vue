<script setup lang="ts">
import HeaderComponent from "@/components/header/HeaderComponent.vue";
</script>

<template>
  <!--
    Definite height chain (h-screen, not min-h-screen): the world canvas is
    absolutely positioned, so main has no intrinsic height. Firefox strictly
    follows the spec here (min-height gives flex children no definite size)
    and would collapse main to 0px, leaving a blank page below the header.
  -->
  <div class="flex h-screen flex-col supports-[height:100dvh]:h-dvh">
    <HeaderComponent />
    <main class="relative min-h-0 flex-1">
      <slot />
    </main>
  </div>
</template>
