<script setup lang="ts">
import { useAuthStore } from "@/stores/auth";
import PageSection from "@/components/commons/layout/PageSection.vue";

const auth = useAuthStore();
</script>

<template>
  <PageSection title="Artist dashboard">
    <p class="text-gray-600">
      Welcome {{ auth.user?.username }} — manage your uploads and sales here.
    </p>
  </PageSection>
</template>
