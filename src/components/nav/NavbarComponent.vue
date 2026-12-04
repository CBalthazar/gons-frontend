<script setup lang="ts">
import { useRouter, RouterLink, useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import RoleBadge from "@/components/auth/RoleBadge.vue";
import BrandLogo from "@/components/commons/brand/BrandLogo.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";
import NavigationModeSwitch from "@/components/settings/NavigationModeSwitch.vue";
import { computed, onBeforeUnmount, ref, watch } from "vue";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const search = ref("");

const isBrowse = computed(() => route.name === "browse");

const firstString = (v: unknown): string => {
  const val = Array.isArray(v) ? v[0] : v;
  return typeof val === "string" ? val : "";
};

// URL -> input (back/forward, direct link)
watch(
  () => route.query.search,
  (v) => {
    const next = firstString(v);
    if (next !== search.value) search.value = next;
  },
  { immediate: true },
);

function go(mode: "push" | "replace") {
  const q = search.value.trim();
  void router[mode]({
    name: "browse",
    query: { ...route.query, search: q || undefined },
  });
}

// Live search, only when already on /browse
let timer: ReturnType<typeof setTimeout> | undefined;
function onInput() {
  if (!isBrowse.value) return;
  clearTimeout(timer);
  timer = setTimeout(() => go("replace"), 300);
}

// Leaving /browse must cancel a pending live search
watch(isBrowse, () => clearTimeout(timer));
onBeforeUnmount(() => clearTimeout(timer));

async function onLogout() {
  await auth.logout();
  await router.push("/");
}

const inputEl = ref<HTMLInputElement | null>(null);

function onClear() {
  search.value = "";
  clearTimeout(timer);
  if (isBrowse.value) go("replace");
  inputEl.value?.focus();
}

function onEnter() {
  clearTimeout(timer);
  if (isBrowse.value) go("replace");
  else if (search.value.trim()) go("push");
}
</script>

<template>
  <nav
    class="flex items-center justify-between border-b border-gray-300 px-4 py-3"
  >
    <BrandLogo />
    <div class="flex items-center gap-6">
      <form
        role="search"
        class="relative w-full max-w-md"
        @submit.prevent="onEnter"
      >
        <input
          ref="inputEl"
          v-model="search"
          type="search"
          placeholder="Search models…"
          aria-label="Search models"
          class="search-input w-full rounded-full border border-gray-300 py-2 pl-10 pr-10 focus:border-gray-500 focus:outline-none"
          @input="onInput"
        />
        <button
          type="submit"
          aria-label="Search"
          class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900"
        >
          <svg
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
        <button
          v-if="search"
          type="button"
          aria-label="Clear search"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900"
          @click="onClear"
        >
          <svg
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </form>
      <RouterLink v-if="auth.canUploadModels" to="/dashboard"
        >Dashboard</RouterLink
      >
      <RouterLink v-if="auth.canAccessModeration" to="/moderation"
        >Moderation</RouterLink
      >
    </div>
    <div class="flex items-center gap-2">
      <NavigationModeSwitch compact />
      <template v-if="auth.isAuthenticated && auth.user">
        <AppButton v-if="auth.canUploadModels" to="/dashboard" size="sm"
          >Upload model</AppButton
        >
        <RouterLink to="/profile" class="flex items-center gap-2">
          <img
            :src="auth.user.avatarUrl || ''"
            :alt="auth.user.username.charAt(0)"
            class="flex size-8 rounded-full bg-gray-200 justify-center items-center"
          />
          <span class="text-sm font-medium">{{ auth.user.username }}</span>
        </RouterLink>
        <RoleBadge v-if="auth.user.roles.includes('admin')" isRole="admin" />
        <AppButton variant="secondary" size="sm" @click="onLogout"
          >Logout</AppButton
        >
      </template>
      <template v-else>
        <AppButton to="/login" variant="secondary" size="sm">Log in</AppButton>
        <AppButton to="/register" size="sm">Sign up</AppButton>
      </template>
    </div>
  </nav>
</template>

<style scoped>
/* Hide the browser's native clear button; we render our own. */
.search-input::-webkit-search-cancel-button,
.search-input::-webkit-search-decoration {
  appearance: none;
  display: none;
}
</style>
