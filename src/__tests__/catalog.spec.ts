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
  it("lists models as an empty contract-shaped page in mock mode", async () => {
    const res = await listModels({ sort: "trending", pageSize: 8 });
    expect(res.data.items).toEqual([]);
    expect(res.data.total).toBe(0);
    expect(res.data.pageSize).toBe(8);
  });

  it("rejects unknown models with 404", async () => {
    await expect(getModel("missing")).rejects.toMatchObject({
      response: { status: 404 },
    });
  });
});

describe("useCatalog", () => {
  it("exposes items, total, loading and error", async () => {
    const catalog = mountComposable(() => useCatalog({ sort: "trending" }));
    await settle();
    expect(catalog.loading.value).toBe(false);
    expect(catalog.items.value).toEqual([]);
    expect(catalog.total.value).toBe(0);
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
