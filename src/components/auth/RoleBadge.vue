<script setup lang="ts">
import { computed } from "vue";
import type { Role } from "@/types/auth";

const props = defineProps<{ isRole: Role }>();

const styles = computed(() => {
  switch (props.isRole) {
    case "admin":
      return "bg-red-100 text-red-800 border-red-300";
    case "moderator":
      return "bg-purple-100 text-purple-800 border-purple-300";
    case "seller":
      return "bg-blue-100 text-blue-800 border-blue-300";
    default:
      return "bg-gray-100 text-gray-800 border-gray-300";
  }
});
</script>

<template>
  <span
    class="rounded-full border px-2 py-0.5 text-xs font-medium"
    :class="styles"
  >
    {{ isRole }}
  </span>
</template>
