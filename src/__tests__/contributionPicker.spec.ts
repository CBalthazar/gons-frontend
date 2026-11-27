import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ContributionPicker from "@/components/model/ContributionPicker.vue";
import type { Contribution, Stage } from "@/types/model";

const c = (id: string, stage: Stage, priceCents: number, parentIds: string[] = [], extra: Partial<Contribution> = {}): Contribution => ({
  id,
  modelId: "m",
  stage,
  title: id,
  priceCents,
  fileFormat: "glb",
  viewer: "three",
  status: "published",
  parentIds,
  author: { id: "a", username: "artist" },
  createdAt: "2024-01-01T00:00:00.000Z",
  ...extra,
});

const contributions = [
  c("base", "model", 50),
  c("texB", "texturing", 25, ["base"]),
  c("texC", "texturing", 75, ["base"]),
  c("rigC", "rigging", 100, ["texC"]),
  c("draft", "lighting", 10, ["base"], { status: "pending" }),
];

function mountPicker(modelValue: string[]) {
  return mount(ContributionPicker, { props: { contributions, currency: "EUR", modelValue } });
}
const emitted = (w: ReturnType<typeof mountPicker>) => w.emitted("update:modelValue")?.at(-1)?.[0];

describe("ContributionPicker", () => {
  it("groups options by stage and flags alternatives", () => {
    const w = mountPicker(["base"]);
    expect(w.text()).toContain("Texturing");
    expect(w.text()).toContain("2 alternatives, pick one");
  });

  it("marks what a pick is built on as included", () => {
    const w = mountPicker(["rigC"]);
    expect(w.get('[data-testid="option-base"]').attributes("aria-pressed")).toBe("true");
    expect(w.get('[data-testid="option-base"]').text()).toContain("Included");
    expect(w.get('[data-testid="option-texC"]').attributes("aria-pressed")).toBe("true");
    expect(w.get('[data-testid="option-texB"]').attributes("aria-pressed")).toBe("false");
  });

  it("swaps to an alternative instead of combining it", async () => {
    const w = mountPicker(["texB"]);
    await w.get('[data-testid="option-texC"]').trigger("click");
    expect(emitted(w)).toEqual(["texC"]);
  });

  it("keeps compatible picks", async () => {
    const w = mountPicker(["texB"]);
    await w.get('[data-testid="option-base"]').trigger("click");
    expect(emitted(w)).toEqual(["texB", "base"]);
  });

  it("toggles a pick off", async () => {
    const w = mountPicker(["texB"]);
    await w.get('[data-testid="option-texB"]').trigger("click");
    expect(emitted(w)).toEqual([]);
  });

  it("does not let pending work be picked", async () => {
    const w = mountPicker(["base"]);
    const draft = w.get('[data-testid="option-draft"]');
    expect(draft.attributes("disabled")).toBeDefined();
    expect(draft.text()).toContain("Pending review");
    await draft.trigger("click");
    expect(w.emitted("update:modelValue")).toBeUndefined();
  });
});
