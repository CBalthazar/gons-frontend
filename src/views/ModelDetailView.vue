<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import axios from "axios";
import { useModel } from "@/composables/useModel";
import { checkout, downloadContribution, fileLink, quoteSelection } from "@/api/models";
import { useAuthStore } from "@/stores/auth";
import { formatPrice, resolveSelection, toNodes } from "@/domain/pricing";
import { formatLabel } from "@/world/formats";
import { STAGES, STAGE_LABELS, type FileLink, type Quote } from "@/types/model";
import ModelViewer from "@/components/world/ModelViewer.vue";
import ContributionPicker from "@/components/model/ContributionPicker.vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const route = useRoute();
const auth = useAuthStore();
const id = computed(() => route.params.id as string);
const { data, loading, error, refetch } = useModel(id);
const triangleCount = ref<number | null>(null);

const contributions = computed(() => data.value?.contributions ?? []);
const published = computed(() => contributions.value.filter((c) => c.status === "published"));
const nodes = computed(() => toNodes(published.value));
const nodeMap = computed(() => new Map(nodes.value.map((n) => [n.id, n])));

/* ------------------------------------------------------------ selection */

const selection = ref<string[]>([]);
// Start from the base model so the price is visible right away.
watch(
  () => data.value?.id,
  () => {
    const base = published.value.find((c) => c.stage === "model");
    selection.value = base ? [base.id] : [];
  },
  { immediate: true },
);

const included = computed<string[]>(() => {
  try {
    return resolveSelection(nodes.value, selection.value);
  } catch {
    return [];
  }
});
const byId = (cid: string) => contributions.value.find((c) => c.id === cid);

/* ------------------------------------------------------------ quote */

const quote = ref<Quote | null>(null);
const quoteError = ref<string | null>(null);
let quoteSeq = 0;
watch(
  [selection, () => auth.isAuthenticated, () => data.value],
  async () => {
    const seq = ++quoteSeq;
    quoteError.value = null;
    if (!data.value || selection.value.length === 0) {
      quote.value = null;
      return;
    }
    if (!auth.isAuthenticated) {
      // Anonymous: show the artists' prices; the platform fee is added at checkout.
      const subtotal = included.value.reduce((s, cid) => s + (nodeMap.value.get(cid)?.priceCents ?? 0), 0);
      quote.value = {
        currency: data.value.currency,
        lines: [],
        subtotalCents: subtotal,
        platformFeeCents: 0,
        totalCents: subtotal,
      };
      return;
    }
    try {
      const q = await quoteSelection(data.value.id, selection.value);
      if (seq === quoteSeq) quote.value = q;
    } catch (e) {
      if (seq === quoteSeq) quoteError.value = messageOf(e, "Could not price this selection.");
    }
  },
  { deep: true, immediate: true },
);

const toPay = computed(() => quote.value?.lines.filter((l) => !l.owned).length ?? 0);

/* ------------------------------------------------------------ 3D / image preview */

// Show the most advanced layer of the chosen chain the viewer is allowed to open.
const previewTarget = computed(() => {
  const owned = included.value
    .map(byId)
    .filter((c) => c?.owned && c.viewer === "three")
    .sort((a, b) => STAGES.indexOf(b!.stage) - STAGES.indexOf(a!.stage));
  return owned[0];
});
const viewLink = ref<FileLink | null>(null);
watch(
  () => previewTarget.value?.id,
  async (cid) => {
    viewLink.value = null;
    if (!cid) return;
    try {
      const link = await fileLink(cid, "view");
      if (previewTarget.value?.id === cid) viewLink.value = link;
    } catch {
      viewLink.value = null; // fall back to the preview image
    }
  },
  { immediate: true },
);
const previewImage = computed(() => {
  const withImage = included.value.map(byId).filter((c) => c?.previewUrl);
  return withImage.at(-1)?.previewUrl ?? data.value?.previewUrl ?? "";
});

/* ------------------------------------------------------------ buy & download */

const buying = ref(false);
const actionError = ref<string | null>(null);
const notice = ref<string | null>(null);

function messageOf(e: unknown, fallback: string): string {
  if (axios.isAxiosError(e)) return (e.response?.data as { message?: string } | undefined)?.message ?? fallback;
  return e instanceof Error && e.message ? e.message : fallback;
}

async function onBuy(): Promise<void> {
  if (!data.value) return;
  buying.value = true;
  actionError.value = null;
  try {
    const outcome = await checkout(data.value.id, selection.value);
    if (outcome.status === "pending" && outcome.url) {
      window.location.assign(outcome.url); // hosted payment page
      return;
    }
    await refetch();
    notice.value = "Unlocked. You can download your files below.";
  } catch (e) {
    actionError.value = messageOf(e, "Checkout failed. Please try again.");
  } finally {
    buying.value = false;
  }
}

async function onDownload(cid: string): Promise<void> {
  actionError.value = null;
  try {
    await downloadContribution(cid);
  } catch (e) {
    actionError.value = messageOf(e, "Download failed. Please try again.");
  }
}

const downloads = computed(() => included.value.map(byId).filter((c) => c?.owned));

// Back from the payment page: the confirmation webhook can lag a few seconds.
let poll: ReturnType<typeof setTimeout> | undefined;
watch(
  () => [route.query.checkout, data.value?.id] as const,
  ([flag, mid]) => {
    clearTimeout(poll);
    if (flag === "cancelled") actionError.value = "Payment cancelled. You have not been charged.";
    if (flag !== "success" || !mid) return;
    notice.value = "Payment received. Unlocking your files…";
    let tries = 0;
    const tick = async () => {
      await refetch();
      if (downloads.value.length > 1 || ++tries >= 6) {
        if (tries < 6) notice.value = "Unlocked. You can download your files below.";
        return;
      }
      poll = setTimeout(() => void tick(), 2000);
    };
    poll = setTimeout(() => void tick(), 1500);
  },
  { immediate: true },
);
onUnmounted(() => clearTimeout(poll));

const canBuildOn = computed(() => auth.isArtist && published.value.length > 0);
const money = (cents: number) => formatPrice(cents, data.value?.currency ?? "EUR", "Free");
</script>

<template>
  <PageSection :title="data?.name ?? 'Model details'">
    <AppSpinner v-if="loading && !data" label="Loading model…" />
    <AppEmptyState
      v-else-if="error || !data"
      title="Model not found"
      :message="error ?? 'This model does not exist.'"
    >
      <template #actions>
        <AppButton to="/browse">Back to browse</AppButton>
      </template>
    </AppEmptyState>
    <div v-else class="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div class="flex flex-col gap-6">
        <div class="h-[50vh] min-h-72 overflow-hidden rounded-lg border border-gray-200 md:h-[55vh]">
          <ModelViewer
            v-if="viewLink"
            :src="viewLink.url"
            :format="viewLink.format"
            @loaded="triangleCount = $event.triangleCount"
          />
          <div v-else class="flex h-full flex-col items-center justify-center gap-2 bg-gray-50 p-4 text-center">
            <img v-if="previewImage" :src="previewImage" :alt="data.name" class="max-h-full max-w-full object-contain" />
            <p class="text-sm text-gray-600">
              {{ auth.isAuthenticated ? "Get the parts you picked to open them in 3D." : "Log in to view this model in 3D." }}
            </p>
          </div>
        </div>
        <p v-if="data.description" class="text-gray-600">{{ data.description }}</p>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="tag in data.tags"
            :key="tag"
            class="rounded-full border border-gray-300 bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
          >
            {{ tag }}
          </span>
        </div>
      </div>

      <aside class="flex flex-col gap-4">
        <dl class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div class="flex gap-2"><dt class="font-medium">Author:</dt><dd>{{ data.author.username }}</dd></div>
          <div class="flex gap-2"><dt class="font-medium">License:</dt><dd>{{ data.license }}</dd></div>
          <div v-if="triangleCount !== null" class="flex gap-2">
            <dt class="font-medium">Polygons:</dt><dd>{{ triangleCount.toLocaleString() }}</dd>
          </div>
        </dl>

        <div>
          <h2 class="mb-2 text-lg font-semibold">Choose your version</h2>
          <p class="mb-3 text-sm text-gray-600">
            Each layer is made by a different artist and priced separately. Pick the finish you want:
            what it is built on comes with it.
          </p>
          <ContributionPicker v-model="selection" :contributions="contributions" :currency="data.currency" />
        </div>

        <section class="rounded-lg border border-gray-200 p-4" aria-label="Your order">
          <h2 class="mb-2 font-semibold">Your order</h2>
          <ul v-if="quote?.lines.length" class="mb-2 flex flex-col gap-1 text-sm">
            <li v-for="l in quote.lines" :key="l.contributionId" class="flex justify-between gap-2">
              <span>
                {{ byId(l.contributionId)?.title }}
                <span class="text-gray-500">({{ STAGE_LABELS[byId(l.contributionId)?.stage ?? "other"] }})</span>
              </span>
              <span :class="l.owned ? 'text-green-700' : ''">{{ l.owned ? "Owned" : money(l.priceCents) }}</span>
            </li>
          </ul>
          <dl v-if="quote" class="flex flex-col gap-1 border-t border-gray-200 pt-2 text-sm">
            <div class="flex justify-between"><dt>Artists' work</dt><dd>{{ money(quote.subtotalCents) }}</dd></div>
            <div v-if="quote.platformFeeCents > 0" class="flex justify-between text-gray-600">
              <dt>Platform fee (hosting &amp; payouts)</dt><dd>{{ money(quote.platformFeeCents) }}</dd>
            </div>
            <div class="flex justify-between text-base font-bold" data-testid="total">
              <dt>Total</dt><dd>{{ money(quote.totalCents) }}</dd>
            </div>
          </dl>
          <p v-if="quoteError" role="alert" class="text-sm text-red-600">{{ quoteError }}</p>

          <div class="mt-3 flex flex-col gap-2">
            <AppButton v-if="!auth.isAuthenticated" to="/login" variant="primary">Log in to get this</AppButton>
            <AppButton
              v-else-if="toPay > 0 || (quote && quote.totalCents === 0)"
              variant="primary"
              :loading="buying"
              :disabled="!quote || !!quoteError || selection.length === 0"
              @click="onBuy"
            >
              {{ quote && quote.totalCents > 0 ? `Buy for ${money(quote.totalCents)}` : "Get for free" }}
            </AppButton>
            <p v-else class="text-sm text-green-700">You own everything in this selection.</p>
            <p v-if="notice" role="status" class="text-sm text-green-700">{{ notice }}</p>
            <p v-if="actionError" role="alert" class="text-sm text-red-600">{{ actionError }}</p>
          </div>
        </section>

        <section v-if="downloads.length" class="rounded-lg border border-gray-200 p-4" aria-label="Your files">
          <h2 class="mb-2 font-semibold">Your files</h2>
          <ul class="flex flex-col gap-2">
            <li v-for="c in downloads" :key="c!.id" class="flex items-center justify-between gap-2 text-sm">
              <span>{{ c!.title }} <span class="text-gray-500">· {{ formatLabel(c!.fileFormat) }}</span></span>
              <AppButton @click="onDownload(c!.id)">Download</AppButton>
            </li>
          </ul>
          <p class="mt-2 text-xs text-gray-500">
            Links are single-use and personal. Each download carries an invisible licence mark.
          </p>
        </section>

        <AppButton v-if="canBuildOn" :to="`/upload?model=${data.id}`">
          Add your own work on top of this
        </AppButton>
      </aside>
    </div>
  </PageSection>
</template>
