<script setup lang="ts">
import { ref } from "vue";
import { requestPasswordReset } from "@/api/auth";
import { isValidEmail } from "@/utils/validators";
import AuthForm from "@/components/auth/AuthForm.vue";
import FormField from "@/components/auth/FormField.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const email = ref("");
const fieldError = ref<string | null>(null);
const sent = ref(false);
const loading = ref(false);

async function onSubmit() {
  fieldError.value = null;
  if (!isValidEmail(email.value)) {
    fieldError.value = "Please enter a valid email address.";
    return;
  }
  loading.value = true;
  try {
    await requestPasswordReset(email.value.trim());
    sent.value = true; // always show success: prevents account enumeration
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <AuthForm title="Reset password" subtitle="We will email you a reset link if the account exists.">
    <div v-if="sent" class="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-800">
      If an account matches this email, a reset link is on its way.
    </div>
    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
      <FormField label="Email" :error="fieldError" input-id="forgot-email">
        <input
          id="forgot-email"
          v-model="email"
          type="email"
          autocomplete="email"
          class="w-full rounded border px-3 py-2"
          placeholder="you@example.com"
        />
      </FormField>
      <AppButton type="submit" :loading="loading">
        {{ loading ? "Sending…" : "Send reset link" }}
      </AppButton>
    </form>
    <template #footer>
      <RouterLink to="/login" class="underline">Back to login</RouterLink>
    </template>
  </AuthForm>
</template>
