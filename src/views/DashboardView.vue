<script setup lang="ts">
import { onMounted, ref } from "vue";
import axios from "axios";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { myContributions, payoutSummary, startPayoutOnboarding } from "@/api/models";
import { formatPrice } from "@/domain/pricing";
import { STAGE_LABELS, type MyContribution, type PayoutSummary } from "@/types/model";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";

const auth = useAuthStore();
const route = useRoute();
const items = ref<MyContribution[]>([]);
const payouts = ref<PayoutSummary | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const onboarding = ref(false);

const statusClass: Record<string, string> = {
  published: "bg-green-100 text-green-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  draft: "bg-gray-100 text-gray-700",
};

async function load(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    // Coming back from Stripe (?payouts=return) refreshes the account state server-side.
    [items.value, payouts.value] = await Promise.all([myContributions(), payoutSummary()]);
  } catch {
    error.value = "Could not load your dashboard.";
  } finally {
    loading.value = false;
  }
}

async function setupPayouts(): Promise<void> {
  onboarding.value = true;
  try {
    window.location.assign(await startPayoutOnboarding());
  } catch (e) {
    error.value = axios.isAxiosError(e)
      ? ((e.response?.data as { message?: string } | undefined)?.message ?? "Could not start payout setup.")
      : "Could not start payout setup.";
    onboarding.value = false;
  }
}

onMounted(load);
</script>

<template>
  <PageSection title="Artist dashboard" :subtitle="`Welcome ${auth.user?.username ?? ''}`">
    <div class="mb-6 flex flex-wrap gap-2">
      <AppButton to="/upload" variant="primary">Upload work</AppButton>
    </div>
    <AppSpinner v-if="loading" label="Loading…" />
    <p v-else-if="error" role="alert" class="text-sm text-red-600">{{ error }}</p>
    <template v-else>
      <section v-if="payouts" class="mb-8 max-w-xl rounded-lg border border-gray-200 p-4" aria-label="Payouts">
        <h2 class="mb-2 text-lg font-semibold">Payouts</h2>
        <p v-if="route.query.payouts === 'return' && payouts.payoutsEnabled" role="status" class="mb-2 text-sm text-green-700">
          Payout account ready. Your earnings are on their way.
        </p>
        <dl class="mb-3 grid grid-cols-2 gap-2 text-sm">
          <div><dt class="text-gray-500">Paid out</dt><dd class="text-lg font-bold">{{ formatPrice(payouts.paidCents, payouts.currency, "0,00 €") }}</dd></div>
          <div><dt class="text-gray-500">Waiting</dt><dd class="text-lg font-bold">{{ formatPrice(payouts.pendingCents, payouts.currency, "0,00 €") }}</dd></div>
        </dl>
        <template v-if="!payouts.payoutsEnabled">
          <p class="mb-2 text-sm text-gray-600">
            {{ payouts.connected ? "Finish your payout setup to receive your earnings." : "You get paid what you charge. Set up payouts once (a few minutes, handled by Stripe) to receive your earnings: anything earned before is kept for you." }}
          </p>
          <AppButton :loading="onboarding" variant="primary" @click="setupPayouts">
            {{ payouts.connected ? "Continue payout setup" : "Set up payouts" }}
          </AppButton>
        </template>
        <p v-else class="text-sm text-green-700">Payouts are active.</p>
      </section>

      <section aria-label="My work">
        <h2 class="mb-2 text-lg font-semibold">My work</h2>
        <p v-if="!items.length" class="text-sm text-gray-600">Nothing uploaded yet.</p>
        <ul v-else class="flex flex-col divide-y divide-gray-200 rounded-lg border border-gray-200">
          <li v-for="c in items" :key="c.id" class="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <div>
              <router-link v-if="c.status === 'published'" :to="`/models/${c.modelId}`" class="font-medium text-blue-700 hover:underline">
                {{ c.title }}
              </router-link>
              <span v-else class="font-medium">{{ c.title }}</span>
              <span class="text-gray-500"> · {{ STAGE_LABELS[c.stage] }} on {{ c.modelName }}</span>
            </div>
            <div class="flex items-center gap-3">
              <span>{{ formatPrice(c.priceCents, "EUR") }}</span>
              <span>{{ c.sales }} sold</span>
              <span class="rounded px-2 py-0.5 text-xs" :class="statusClass[c.status]">{{ c.status }}</span>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </PageSection>
</template>
