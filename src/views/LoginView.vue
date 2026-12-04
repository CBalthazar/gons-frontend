<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { validateLoginIdentifier } from "@/utils/validators";
import AuthForm from "@/components/auth/AuthForm.vue";
import FormField from "@/components/auth/FormField.vue";
import PasswordInput from "@/components/auth/PasswordInput.vue";
import AuthError from "@/components/auth/AuthError.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const identifier = ref("");
const password = ref("");
const identifierError = ref<string | null>(null);
const passwordError = ref<string | null>(null);
const expired = computed(() => route.query.expired === "1");

function validate(): boolean {
  identifierError.value = validateLoginIdentifier(identifier.value);
  passwordError.value = password.value ? null : "Password is required.";
  return !identifierError.value && !passwordError.value;
}

async function onSubmit() {
  auth.clearError();
  if (!validate()) return;
  const ok = await auth.login({
    identifier: identifier.value.trim(),
    password: password.value,
  });
  if (ok) {
    const redirect =
      typeof route.query.redirect === "string" ? route.query.redirect : "/";
    await router.push(redirect);
  }
}
</script>

<template>
  <AuthForm
    title="Log in"
    subtitle="Access your 3D models marketplace account."
  >
    <div
      v-if="expired"
      class="mb-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800"
    >
      Your session expired. Please log in again.
    </div>
    <AuthError :message="auth.error" class="mb-4" />
    <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
      <FormField
        label="Email or username"
        :error="identifierError"
        input-id="login-identifier"
      >
        <input
          id="login-identifier"
          v-model="identifier"
          type="text"
          autocomplete="username"
          aria-label="Email or username"
          class="w-full rounded border px-3 py-2"
          placeholder="you@example.com"
        />
      </FormField>
      <FormField
        label="Password"
        :error="passwordError"
        input-id="login-password"
      >
        <PasswordInput
          v-model="password"
          input-id="login-password"
          autocomplete-token="current-password"
          placeholder="••••••••"
        />
      </FormField>
      <AppButton type="submit" :loading="auth.status === 'loading'">
        {{ auth.status === "loading" ? "Logging in…" : "Log in" }}
      </AppButton>
    </form>
    <template #footer>
      <p>
        No account yet?
        <RouterLink to="/register" class="underline">Create one</RouterLink>
      </p>
      <p class="mt-1">
        <RouterLink to="/forgot-password" class="underline"
          >Forgot password?</RouterLink
        >
      </p>
    </template>
  </AuthForm>
</template>
