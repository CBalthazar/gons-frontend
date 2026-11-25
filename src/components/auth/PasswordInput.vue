<script setup lang="ts">
import { ref } from "vue";

defineProps<{
  modelValue: string;
  inputId: string;
  autocompleteToken?: string;
  placeholder?: string;
}>();

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const show = ref(false);
</script>

<template>
  <div class="relative">
    <input
      :id="inputId"
      :type="show ? 'text' : 'password'"
      :value="modelValue"
      :autocomplete="autocompleteToken"
      :placeholder="placeholder"
      class="w-full rounded border px-3 py-2 pr-16"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <button
      type="button"
      class="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-gray-600 underline"
      @click="show = !show"
    >
      {{ show ? "Hide" : "Show" }}
    </button>
  </div>
</template>
