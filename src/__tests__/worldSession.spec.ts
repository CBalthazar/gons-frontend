import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useWorldSessionStore } from "@/stores/worldSession";

describe("useWorldSessionStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("tracks ephemeral world preload status without persisting", () => {
    const session = useWorldSessionStore();
    expect(session.worldStatus).toBe("idle");
    session.setWorldStatus("ready");
    expect(session.worldStatus).toBe("ready");
    expect(localStorage.getItem("gons.prefs.navmode")).toBeNull();

    setActivePinia(createPinia());
    expect(useWorldSessionStore().worldStatus).toBe("idle");
  });
});
