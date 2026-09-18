<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

const props = withDefaults(
  defineProps<{
    variant?: Variant;
    size?: Size;
    loading?: boolean;
    disabled?: boolean;
    type?: "button" | "submit" | "reset";
    /** When set, renders a RouterLink instead of a <button>. */
    to?: string;
    /** When set (and `to` is unset), renders a native <a> for external/file URLs. */
    href?: string;
    download?: string | boolean;
  }>(),
  {
    variant: "primary",
    size: "md",
    loading: false,
    disabled: false,
    type: "button",
    to: undefined,
    href: undefined,
    download: undefined,
  },
);

const classes = computed(() => {
  const base =
    "inline-flex items-center justify-center gap-2 rounded font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
  const sizes: Record<Size, string> = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-sm",
  };
  const variants: Record<Variant, string> = {
    primary: "bg-primary-color text-white hover:opacity-90",
    secondary: "border border-gray-300 bg-white text-gray-900 hover:bg-gray-100",
    ghost: "text-gray-700 underline-offset-2 hover:underline",
  };
  return [base, sizes[props.size], variants[props.variant]].join(" ");
});
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes">
    <slot />
  </RouterLink>
  <a v-else-if="href" :href="href" :download="download" :class="classes">
    <slot />
  </a>
  <button v-else :type="type" :class="classes" :disabled="disabled || loading">
    <span v-if="loading" aria-hidden="true" class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
    <slot />
  </button>
</template>
