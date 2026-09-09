<script setup lang="ts">
import ErrorState from "@/components/commons/feedback/ErrorState.vue";
</script>

<template>
  <ErrorState
    code="403"
    title="Access denied"
    message="Your current roles do not grant access to this area (e.g. seller dashboard or moderation)."
  />
</template>
