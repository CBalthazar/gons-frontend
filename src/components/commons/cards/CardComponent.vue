<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

const props = withDefaults(
  defineProps<{
    name: string;
    description?: string;
    imgUrl?: string;
    imgAlt?: string;
    to?: string;
  }>(),
  { description: undefined, imgUrl: undefined, imgAlt: undefined, to: undefined },
);

const imgAltText = computed(() => props.imgAlt ?? props.name);
const isLink = computed(() => !!props.to);
</script>

<template>
  <component
    :is="isLink ? RouterLink : 'article'"
    :to="to"
    class="flex flex-col rounded-lg border bg-gray-100 shadow-md transition hover:shadow-lg"
  >
    <img
      v-if="imgUrl"
      :src="imgUrl"
      :alt="imgAltText"
      class="h-40 w-full rounded-t-lg object-cover"
    />
    <div class="flex flex-col gap-1 px-4 py-2">
      <h2 class="font-semibold">{{ name }}</h2>
      <p v-if="description" class="text-sm text-gray-600">{{ description }}</p>
    </div>
  </component>
</template>
