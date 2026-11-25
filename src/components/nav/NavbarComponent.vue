<script setup lang="ts">
import { useRouter, RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import RoleBadge from "@/components/auth/RoleBadge.vue";
import BrandLogo from "@/components/commons/brand/BrandLogo.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";
import NavigationModeSwitch from "@/components/settings/NavigationModeSwitch.vue";
import { ref } from "vue";

const auth = useAuthStore();
const router = useRouter();
const search = ref("");

async function onLogout() {
  await auth.logout();
  await router.push("/");
}
</script>

<template>
  <nav
    class="flex items-center justify-between border-b border-gray-300 px-4 py-3"
  >
    <BrandLogo />
    <div class="flex items-center gap-6">
      <input
        v-model="search"
        type="search"
        placeholder="Search models…"
        aria-label="Search models"
        class="w-full max-w-md rounded border px-3 py-2"
      />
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
