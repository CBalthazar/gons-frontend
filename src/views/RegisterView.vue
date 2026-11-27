<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import {
  isValidEmail,
  validatePassword,
  validateUsername,
} from "@/utils/validators";
import AuthForm from "@/components/auth/AuthForm.vue";
import FormField from "@/components/auth/FormField.vue";
import PasswordInput from "@/components/auth/PasswordInput.vue";
import AuthError from "@/components/auth/AuthError.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const email = ref("");
const username = ref("");
const password = ref("");
const confirm = ref("");
const errors = ref<{
  email?: string;
  username?: string;
  password?: string;
  confirm?: string;
}>({});

function validate(): boolean {
  const next: typeof errors.value = {};
  if (!isValidEmail(email.value))
    next.email = "Please enter a valid email address.";
  const usernameError = validateUsername(username.value);
  if (usernameError) next.username = usernameError;
  const passwordError = validatePassword(password.value);
  if (passwordError) next.password = passwordError;
  if (confirm.value !== password.value)
    next.confirm = "Passwords do not match.";
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function onSubmit() {
  auth.clearError();
  if (!validate()) return;
  const ok = await auth.register({
    email: email.value.trim(),
    username: username.value.trim(),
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
    title="Create account"
    subtitle="Join as a buyer — upgrade to artist later."
  >
    <AuthError :message="auth.error" class="mb-4" />
    <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
      <FormField label="Email" :error="errors.email" input-id="register-email">
        <input
          id="register-email"
          v-model="email"
          type="email"
          autocomplete="email"
          aria-label="Email"
          class="w-full rounded border px-3 py-2"
          placeholder="you@example.com"
        />
      </FormField>
      <FormField
        label="Username"
        :error="errors.username"
        input-id="register-username"
        hint="3–30 chars: letters, numbers, dots, underscores, dashes."
      >
        <input
          id="register-username"
          v-model="username"
          type="text"
          autocomplete="username"
          aria-label="Username"
          class="w-full rounded border px-3 py-2"
          placeholder="model_hunter"
        />
      </FormField>
      <FormField
        label="Password"
        :error="errors.password"
        input-id="register-password"
        hint="Min. 8 chars with upper, lower and digit."
      >
        <PasswordInput
          v-model="password"
          input-id="register-password"
          autocomplete-token="new-password"
          placeholder="••••••••"
        />
      </FormField>
      <FormField
        label="Confirm password"
        :error="errors.confirm"
        input-id="register-confirm"
      >
        <PasswordInput
          v-model="confirm"
          input-id="register-confirm"
          autocomplete-token="new-password"
          placeholder="••••••••"
        />
      </FormField>
      <AppButton type="submit" :loading="auth.status === 'loading'">
        {{ auth.status === "loading" ? "Creating account…" : "Create account" }}
      </AppButton>
    </form>
    <template #footer>
      <p>
        Already have an account?
        <RouterLink to="/login" class="underline">Log in</RouterLink>
      </p>
    </template>
  </AuthForm>
</template>
