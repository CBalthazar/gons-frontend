import { ref } from "vue";
import { defineStore } from "pinia";

export type WorldStatus = "idle" | "loading" | "ready" | "unsupported";

/**
 * Ephemeral 3D-world session state (chunk preload / renderer support).
 * Deliberately separate from persisted user preferences: nothing here
 * survives a reload, so it must never mix with localStorage-backed state.
 */
export const useWorldSessionStore = defineStore("worldSession", () => {
  const worldStatus = ref<WorldStatus>("idle");

  function setWorldStatus(status: WorldStatus): void {
    worldStatus.value = status;
  }

  return { worldStatus, setWorldStatus };
});
