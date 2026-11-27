<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import axios from "axios";
import { addContribution, createModel, getModel, listModels } from "@/api/models";
import { ACCEPT_ATTRIBUTE, FORMATS, PREVIEW_ACCEPT, formatOf } from "@/world/formats";
import { DEFAULT_MAX_MODEL_BYTES } from "@/world/loadModel";
import { STAGES, STAGE_LABELS, type Model3D, type ModelLicense, type Stage } from "@/types/model";
import ContributionPicker from "@/components/model/ContributionPicker.vue";
import PageSection from "@/components/commons/layout/PageSection.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const route = useRoute();
const router = useRouter();

type Mode = "new" | "build";
const mode = ref<Mode>(route.query.model ? "build" : "new");

/* ------------------------------------------------------------ form state */

const name = ref("");
const description = ref("");
const priceEuros = ref("0");
const license = ref<ModelLicense>("personal");
const tags = ref("");
const stage = ref<Stage>("texturing");
const file = ref<File | null>(null);
const preview = ref<File | null>(null);
const parentIds = ref<string[]>([]);

const progress = ref(0);
const submitting = ref(false);
const error = ref<string | null>(null);
const done = ref<string | null>(null);

/* ------------------------------------------------------------ target model (build mode) */

const search = ref("");
const results = ref<Model3D[]>([]);
const target = ref<Model3D | null>(null);

async function loadTarget(id: string): Promise<void> {
  try {
    target.value = (await getModel(id)).data;
    parentIds.value = [];
  } catch {
    target.value = null;
    error.value = "That model could not be loaded.";
  }
}
if (typeof route.query.model === "string") void loadTarget(route.query.model);

let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, (q) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    results.value = q.trim() ? (await listModels({ search: q.trim(), pageSize: 6 })).data.items : [];
  }, 300);
});

/** Stages that stack on something need parents; a new base model ("model") is an alternative start. */
const needsParents = computed(() => mode.value === "build" && stage.value !== "model");

/* ------------------------------------------------------------ validation */

const priceCents = computed(() => Math.round(Number.parseFloat(priceEuros.value.replace(",", ".")) * 100));

const problems = computed<string[]>(() => {
  const out: string[] = [];
  if (!file.value) out.push("Choose the file to upload.");
  else {
    if (!formatOf(file.value.name)) out.push(`Unsupported file type. Accepted: ${Object.keys(FORMATS).join(", ")}.`);
    if (file.value.size > DEFAULT_MAX_MODEL_BYTES) out.push("The file is larger than 50 MB.");
  }
  if (preview.value) {
    const f = formatOf(preview.value.name);
    if (!f || FORMATS[f]?.viewer !== "image") out.push("The preview must be a PNG, JPG or WebP image.");
  }
  if (mode.value === "new" && name.value.trim().length < 2) out.push("Give your asset a name.");
  if (mode.value === "build") {
    if (!target.value) out.push("Choose the model you are working on.");
    if (name.value.trim().length < 2) out.push("Give your work a title.");
    if (needsParents.value && parentIds.value.length === 0) out.push("Pick the work yours is built on.");
  }
  if (!Number.isFinite(priceCents.value) || priceCents.value < 0) out.push("Enter a valid price (0 for free).");
  return out;
});

/* ------------------------------------------------------------ submit */

function onFile(e: Event, kind: "file" | "preview"): void {
  const f = (e.target as HTMLInputElement).files?.[0] ?? null;
  if (kind === "file") file.value = f;
  else preview.value = f;
}

function messageOf(e: unknown): string {
  if (axios.isAxiosError(e)) return (e.response?.data as { message?: string } | undefined)?.message ?? "Upload failed.";
  return "Upload failed.";
}

async function onSubmit(): Promise<void> {
  if (problems.value.length || !file.value) return;
  submitting.value = true;
  error.value = null;
  progress.value = 0;
  try {
    if (mode.value === "new") {
      const created = await createModel(
        {
          name: name.value.trim(),
          ...(description.value.trim() ? { description: description.value.trim() } : {}),
          file: file.value,
          ...(preview.value ? { preview: preview.value } : {}),
          priceCents: priceCents.value,
          currency: "EUR",
          license: license.value,
          tags: tags.value.split(",").map((t) => t.trim()).filter(Boolean),
        },
        (p) => (progress.value = p),
      );
      done.value = `"${created.name}" was sent for review. Once approved it appears in the catalog and others can build on it.`;
    } else {
      await addContribution(
        target.value!.id,
        {
          stage: stage.value,
          title: name.value.trim(),
          ...(description.value.trim() ? { description: description.value.trim() } : {}),
          file: file.value,
          ...(preview.value ? { preview: preview.value } : {}),
          priceCents: priceCents.value,
          parentIds: needsParents.value ? parentIds.value : [],
        },
        (p) => (progress.value = p),
      );
      done.value = `Your ${STAGE_LABELS[stage.value].toLowerCase()} was sent for review. You are paid as soon as someone buys it.`;
    }
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    submitting.value = false;
  }
}

function again(): void {
  done.value = null;
  file.value = null;
  preview.value = null;
  name.value = "";
  description.value = "";
  void router.replace({ query: target.value ? { model: target.value.id } : {} });
}

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";
</script>

<template>
  <PageSection title="Upload your work" subtitle="Share a new asset, or add your craft to someone else's: texturing, rigging, UVs, lighting…">
    <div v-if="done" class="flex max-w-xl flex-col gap-3 rounded-lg border border-green-300 bg-green-50 p-4" role="status">
      <p>{{ done }}</p>
      <div class="flex gap-2">
        <AppButton variant="primary" @click="again">Upload another</AppButton>
        <AppButton to="/dashboard">Go to dashboard</AppButton>
      </div>
    </div>

    <form v-else class="flex max-w-2xl flex-col gap-4" novalidate @submit.prevent="onSubmit">
      <fieldset class="flex gap-2" aria-label="What are you uploading">
        <label class="flex-1 cursor-pointer rounded-lg border p-3" :class="mode === 'new' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'">
          <input v-model="mode" type="radio" value="new" class="sr-only" />
          <span class="block font-medium">A new asset</span>
          <span class="text-xs text-gray-600">Your own base model, others can build on it.</span>
        </label>
        <label class="flex-1 cursor-pointer rounded-lg border p-3" :class="mode === 'build' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'">
          <input v-model="mode" type="radio" value="build" class="sr-only" />
          <span class="block font-medium">Work on an existing asset</span>
          <span class="text-xs text-gray-600">Add a layer or an alternative to published work.</span>
        </label>
      </fieldset>

      <template v-if="mode === 'build'">
        <div v-if="!target" class="flex flex-col gap-2">
          <label for="find" class="text-sm font-medium">Find the model</label>
          <input id="find" v-model="search" :class="inputClass" type="search" placeholder="Search the catalog…" />
          <ul v-if="results.length" class="flex flex-col gap-1">
            <li v-for="m in results" :key="m.id">
              <button type="button" class="w-full rounded border border-gray-200 px-3 py-2 text-left text-sm hover:bg-gray-50" @click="loadTarget(m.id)">
                {{ m.name }} <span class="text-gray-500">by {{ m.author.username }}</span>
              </button>
            </li>
          </ul>
        </div>
        <template v-else>
          <p class="text-sm">
            Working on <strong>{{ target.name }}</strong>
            <button type="button" class="ml-2 text-blue-700 underline" @click="target = null">change</button>
          </p>

          <div>
            <label for="stage" class="mb-1 block text-sm font-medium">What did you do?</label>
            <select id="stage" v-model="stage" :class="inputClass">
              <option v-for="s in STAGES" :key="s" :value="s">{{ STAGE_LABELS[s] }}{{ s === "model" ? " (alternative base)" : "" }}</option>
            </select>
          </div>

          <div v-if="needsParents">
            <p class="mb-1 text-sm font-medium">Which work is yours built on?</p>
            <p class="mb-2 text-xs text-gray-600">
              Pick the last layer you started from (everything under it counts). Sitting on the same layer as
              another artist makes your work a side-by-side alternative.
            </p>
            <ContributionPicker
              v-model="parentIds"
              :contributions="target.contributions ?? []"
              :currency="target.currency"
            />
          </div>
        </template>
      </template>

      <div>
        <label for="name" class="mb-1 block text-sm font-medium">{{ mode === "new" ? "Name" : "Title of your work" }}</label>
        <input id="name" v-model="name" :class="inputClass" maxlength="120" required />
      </div>
      <div>
        <label for="desc" class="mb-1 block text-sm font-medium">Description <span class="font-normal text-gray-500">(optional)</span></label>
        <textarea id="desc" v-model="description" :class="inputClass" rows="3" maxlength="5000" />
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="price" class="mb-1 block text-sm font-medium">Your price (EUR)</label>
          <input id="price" v-model="priceEuros" :class="inputClass" inputmode="decimal" />
          <p class="mt-1 text-xs text-gray-500">You receive exactly this. The platform fee is added on top for the buyer.</p>
        </div>
        <div v-if="mode === 'new'">
          <label for="license" class="mb-1 block text-sm font-medium">License</label>
          <select id="license" v-model="license" :class="inputClass">
            <option value="personal">Personal</option>
            <option value="commercial">Commercial</option>
            <option value="extended">Extended</option>
          </select>
        </div>
      </div>
      <div v-if="mode === 'new'">
        <label for="tags" class="mb-1 block text-sm font-medium">Tags <span class="font-normal text-gray-500">(comma separated)</span></label>
        <input id="tags" v-model="tags" :class="inputClass" placeholder="animal, low-poly" />
      </div>

      <div>
        <label for="file" class="mb-1 block text-sm font-medium">File</label>
        <input id="file" type="file" :accept="ACCEPT_ATTRIBUTE" class="block w-full text-sm" @change="onFile($event, 'file')" />
        <p class="mt-1 text-xs text-gray-500">
          GLB, glTF, OBJ, FBX, STL, PLY, DAE, 3MF (shown in 3D) · Blend, ZIP, PNG, JPG, WebP (download only) · up to 50 MB
        </p>
      </div>
      <div>
        <label for="preview" class="mb-1 block text-sm font-medium">Preview image <span class="font-normal text-gray-500">(shown before purchase)</span></label>
        <input id="preview" type="file" :accept="PREVIEW_ACCEPT" class="block w-full text-sm" @change="onFile($event, 'preview')" />
      </div>

      <ul v-if="problems.length && (file || name)" class="list-disc pl-5 text-sm text-amber-800" aria-live="polite">
        <li v-for="p in problems" :key="p">{{ p }}</li>
      </ul>
      <p v-if="error" role="alert" class="text-sm text-red-600">{{ error }}</p>
      <progress v-if="submitting" :value="progress" max="100" class="w-full" aria-label="Upload progress" />

      <div>
        <AppButton type="submit" variant="primary" :loading="submitting" :disabled="problems.length > 0">Send for review</AppButton>
      </div>
    </form>
  </PageSection>
</template>
