import { computed, ref } from "vue";
import { defineStore } from "pinia";
import {
  DEFAULT_KEYMAP,
  detectKeyboardLayout,
  findKeyConflict,
  guessLayoutFromLocale,
  isValidKeymap,
  type KeyboardLayout,
  type Keymap,
  type ResolvedLayout,
  type WorldAction,
} from "@/world/keymap";

export type NavigationMode = "marketplace" | "world";

const MODE_KEY = "gons.prefs.navmode";
const LAYOUT_KEY = "gons.prefs.kblayout";
const KEYMAP_KEY = "gons.prefs.keymap";

function readStoredMode(): NavigationMode {
  try {
    return localStorage.getItem(MODE_KEY) === "world" ? "world" : "marketplace";
  } catch {
    return "marketplace";
  }
}

function readStoredLayout(): KeyboardLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (raw === "qwerty" || raw === "azerty" || raw === "auto") return raw;
  } catch {
    // ignore -> default below
  }
  return "auto";
}

function readStoredKeymap(): Keymap {
  try {
    const raw = localStorage.getItem(KEYMAP_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidKeymap(parsed)) return { ...DEFAULT_KEYMAP, ...parsed };
    }
  } catch {
    // corrupted storage -> defaults below
  }
  return { ...DEFAULT_KEYMAP };
}

export const usePreferencesStore = defineStore("preferences", () => {
  const navigationMode = ref<NavigationMode>(readStoredMode());
  const keyboardLayout = ref<KeyboardLayout>(readStoredLayout());
  const detectedLayout = ref<ResolvedLayout>(
    guessLayoutFromLocale(typeof navigator !== "undefined" ? navigator.language : ""),
  );
  /** Live keymap object: controls read it every frame, so rebinds apply instantly. */
  const keymap = ref<Keymap>(readStoredKeymap());
  const keymapError = ref<string | null>(null);

  const isWorldMode = computed(() => navigationMode.value === "world");
  const effectiveLayout = computed<ResolvedLayout>(() =>
    keyboardLayout.value === "auto" ? detectedLayout.value : keyboardLayout.value,
  );

  function setMode(mode: NavigationMode): void {
    navigationMode.value = mode;
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Private browsing etc. — preference simply won't persist.
    }
  }

  function toggleMode(): void {
    setMode(navigationMode.value === "world" ? "marketplace" : "world");
  }

  function setKeyboardLayout(layout: KeyboardLayout): void {
    keyboardLayout.value = layout;
    try {
      localStorage.setItem(LAYOUT_KEY, layout);
    } catch {
      // Private browsing etc. — preference simply won't persist.
    }
    if (layout !== "auto") detectedLayout.value = layout;
    else void refreshDetectedLayout();
  }

  /** Resolves the physical layout via the Keyboard API (once, cached). */
  async function refreshDetectedLayout(): Promise<void> {
    detectedLayout.value = await detectKeyboardLayout();
  }

  /**
   * Rebinds an action. Returns false + sets keymapError when the code is
   * already taken (arrows included); the existing binding is kept.
   */
  function bindKey(action: WorldAction, code: string): boolean {
    const conflict = findKeyConflict(keymap.value, action, code);
    if (conflict) {
      keymapError.value =
        conflict === "arrows"
          ? "This key is reserved for arrow-key movement."
          : `This key is already used for another action.`;
      return false;
    }
    keymapError.value = null;
    keymap.value = { ...keymap.value, [action]: code };
    try {
      localStorage.setItem(KEYMAP_KEY, JSON.stringify(keymap.value));
    } catch {
      // ignore persistence failure; in-memory binding still applies
    }
    return true;
  }

  function resetKeymap(): void {
    keymapError.value = null;
    keymap.value = { ...DEFAULT_KEYMAP };
    try {
      localStorage.removeItem(KEYMAP_KEY);
    } catch {
      // ignore
    }
  }

  return {
    navigationMode,
    isWorldMode,
    setMode,
    toggleMode,
    keyboardLayout,
    detectedLayout,
    effectiveLayout,
    keymap,
    keymapError,
    setKeyboardLayout,
    refreshDetectedLayout,
    bindKey,
    resetKeymap,
  };
});
