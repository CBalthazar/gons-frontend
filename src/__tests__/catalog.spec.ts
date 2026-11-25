import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { getModel, listModels } from "@/api/models";
import { useCatalog } from "@/composables/useCatalog";
import { useModel } from "@/composables/useModel";

/** Mock backend latency is timer-based; flushPromises alone won't settle it. */
function settle(ms = 500): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mountComposable<T>(fn: () => T): T {
  let result!: T;
  mount(
    defineComponent({
      setup() {
        result = fn();
        return () => h("div");
      },
    }),
  );
  return result;
}

describe("catalog api", () => {
  it("lists seeded fixtures in mock mode", async () => {
    const res = await listModels({ sort: "trending", pageSize: 8 });
    expect(res.data.items.length).toBeGreaterThan(0);
    expect(res.data.total).toBe(res.data.items.length);
    expect(res.data.pageSize).toBe(8);
    for (const item of res.data.items) {
      expect(item).not.toHaveProperty("fileUrl");
    }
  });

  it("filters by search query", async () => {
    const res = await listModels({ search: "fox" });
    expect(res.data.items.map((m) => m.id)).toEqual(["fox"]);
  });

  it("rejects unknown models with 404", async () => {
    await expect(getModel("missing")).rejects.toMatchObject({
      response: { status: 404 },
    });
  });

  it("returns fixture models by id", async () => {
    const res = await getModel("duck");
    expect(res.data.name).toBe("Rubber Duck");
  });
});

describe("useCatalog", () => {
  it("exposes items, total, loading and error", async () => {
    const catalog = mountComposable(() => useCatalog({ sort: "trending" }));
    await settle();
    expect(catalog.loading.value).toBe(false);
    expect(catalog.items.value.map((m) => m.id)).toEqual(["duck", "fox"]);
    expect(catalog.total.value).toBe(2);
    expect(catalog.error.value).toBeNull();
  });
});

describe("useModel", () => {
  it("surfaces a friendly error for missing models", async () => {
    const model = mountComposable(() => useModel("missing"));
    await settle();
    expect(model.loading.value).toBe(false);
    expect(model.data.value).toBeNull();
    expect(model.error.value).toBe("Model not found.");
  });
});
