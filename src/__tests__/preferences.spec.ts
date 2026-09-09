import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { usePreferencesStore } from "@/stores/preferences";

describe("usePreferencesStore", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("defaults to marketplace mode", () => {
    const prefs = usePreferencesStore();
    expect(prefs.navigationMode).toBe("marketplace");
    expect(prefs.isWorldMode).toBe(false);
  });

  it("persists the mode across store instances (page reload)", () => {
    const prefs = usePreferencesStore();
    prefs.setMode("world");
    expect(localStorage.getItem("gons.prefs.navmode")).toBe("world");

    setActivePinia(createPinia());
    expect(usePreferencesStore().navigationMode).toBe("world");
  });

  it("toggles between marketplace and world", () => {
    const prefs = usePreferencesStore();
    prefs.toggleMode();
    expect(prefs.navigationMode).toBe("world");
    prefs.toggleMode();
    expect(prefs.navigationMode).toBe("marketplace");
  });

  it("rebinds keys with conflict detection and persists them", () => {
    const prefs = usePreferencesStore();
    expect(prefs.bindKey("forward", "KeyT")).toBe(true);
    expect(prefs.keymap.forward).toBe("KeyT");
    expect(JSON.parse(localStorage.getItem("gons.prefs.keymap") ?? "{}").forward).toBe(
      "KeyT",
    );

    expect(prefs.bindKey("back", "KeyT")).toBe(false);
    expect(prefs.keymap.back).toBe("KeyS"); // kept
    expect(prefs.keymapError).toBeTruthy();

    expect(prefs.bindKey("back", "ArrowUp")).toBe(false); // arrows reserved

    prefs.resetKeymap();
    expect(prefs.keymap.forward).toBe("KeyW");
    expect(prefs.keymapError).toBeNull();
  });

  it("stores the keyboard layout preference", () => {
    const prefs = usePreferencesStore();
    expect(prefs.keyboardLayout).toBe("auto");
    prefs.setKeyboardLayout("azerty");
    expect(prefs.effectiveLayout).toBe("azerty");
    expect(localStorage.getItem("gons.prefs.kblayout")).toBe("azerty");
  });
});
