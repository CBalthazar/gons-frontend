<script setup lang="ts">
import { useAuthStore } from "@/stores/auth";
import { usePreferencesStore } from "@/stores/preferences";
import RoleBadge from "@/components/auth/RoleBadge.vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import NavigationModeSwitch from "@/components/settings/NavigationModeSwitch.vue";
import KeymapSettings from "@/components/settings/KeymapSettings.vue";

const auth = useAuthStore();
const prefs = usePreferencesStore();
</script>

<template>
  <PageSection title="Profile" max-width="max-w-2xl">
    <div v-if="auth.user" class="rounded border p-4">
      <p><strong>Username:</strong> {{ auth.user.username }}</p>
      <p><strong>Email:</strong> {{ auth.user.email }}</p>
      <div class="mt-2 flex items-center gap-2">
        <strong>Roles:</strong>
        <RoleBadge v-for="role in auth.user.roles" :key="role" :isRole="role" />
      </div>
    </div>
    <section aria-labelledby="prefs-heading" class="mt-6 rounded border p-4">
      <h2 id="prefs-heading" class="text-lg font-semibold">Preferences</h2>
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <NavigationModeSwitch />
        <p class="text-sm text-gray-600">
          {{
            prefs.isWorldMode
              ? "You navigate in the 3D world. Switch back anytime."
              : "Classic marketplace navigation. The 3D world loads in the background."
          }}
        </p>
      </div>
    </section>
    <section aria-labelledby="controls-heading" class="mt-6 rounded border p-4">
      <h2 id="controls-heading" class="text-lg font-semibold">
        3D world controls
      </h2>
      <div class="mt-3">
        <KeymapSettings />
      </div>
    </section>
  </PageSection>
</template>
