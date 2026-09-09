<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { usePreferencesStore } from "@/stores/preferences";
import {
  ACTION_LABELS,
  WORLD_ACTIONS,
  resolveKeyLabel,
  type KeyboardLayout,
  type WorldAction,
} from "@/world/keymap";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const prefs = usePreferencesStore();
const { keyboardLayout, effectiveLayout, keymap, keymapError, detectedLayout } =
  storeToRefs(prefs);

const listeningFor = ref<WorldAction | null>(null);

const layoutOptions: Array<{ value: KeyboardLayout; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "qwerty", label: "QWERTY" },
  { value: "azerty", label: "AZERTY" },
];

const detectedNote = computed(() =>
  keyboardLayout.value === "auto"
    ? `Detected: ${detectedLayout.value.toUpperCase()}`
    : null,
);

function keyLabel(action: WorldAction): string {
  return resolveKeyLabel(keymap.value[action], effectiveLayout.value);
}

function startListening(action: WorldAction): void {
  listeningFor.value = action;
  window.addEventListener("keydown", onCapture, { capture: true });
}

function stopListening(): void {
  listeningFor.value = null;
  window.removeEventListener("keydown", onCapture, { capture: true });
}

function onCapture(e: KeyboardEvent): void {
  e.preventDefault();
  e.stopPropagation();
  const action = listeningFor.value;
  if (!action) return;
  if (e.code === "Escape") {
    stopListening();
    return;
  }
  if (prefs.bindKey(action, e.code)) stopListening();
  // On conflict the error shows and listening continues for another try.
}

onUnmounted(stopListening);
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <label for="kb-layout" class="text-sm font-medium">Keyboard layout</label>
      <select
        id="kb-layout"
        :value="keyboardLayout"
        class="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm"
        @change="prefs.setKeyboardLayout(($event.target as HTMLSelectElement).value as KeyboardLayout)"
      >
        <option v-for="option in layoutOptions" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <span v-if="detectedNote" class="text-xs text-gray-500">{{ detectedNote }}</span>
    </div>

    <ul class="flex flex-col gap-2">
      <li
        v-for="action in WORLD_ACTIONS"
        :key="action"
        class="flex items-center justify-between gap-3 rounded border border-gray-200 px-3 py-2"
      >
        <span class="text-sm">{{ ACTION_LABELS[action] }}</span>
        <span class="flex items-center gap-2">
          <kbd class="rounded border border-gray-300 bg-gray-100 px-2 py-0.5 font-mono text-xs">
            {{ keyLabel(action) }}
          </kbd>
          <AppButton
            variant="secondary"
            size="sm"
            @click="startListening(action)"
          >
            {{ listeningFor === action ? "Press a key… (Esc cancels)" : "Rebind" }}
          </AppButton>
        </span>
      </li>
    </ul>

    <p v-if="keymapError" role="alert" class="text-sm text-red-600">{{ keymapError }}</p>
    <p class="text-xs text-gray-500">Arrow keys always work as alternates for movement.</p>

    <div>
      <AppButton variant="secondary" size="sm" @click="prefs.resetKeymap()">
        Reset to defaults
      </AppButton>
    </div>
  </div>
</template>
