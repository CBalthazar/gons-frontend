import { describe, expect, it } from "vitest";
import {
  SelectionError,
  canCombine,
  computeFee,
  computeQuote,
  resolveSelection,
} from "@/domain/pricing";
import type { Stage } from "@/types/model";

const n = (id: string, stage: Stage, priceCents: number, parentIds: string[] = [], authorId = "a") => ({
  id,
  stage,
  priceCents,
  parentIds,
  authorId,
});

// A models it (0.50); B (0.25) and C (0.75) each texture it; D rigs C's version (1.00).
const graph = [
  n("model", "model", 50, [], "A"),
  n("texB", "texturing", 25, ["model"], "B"),
  n("texC", "texturing", 75, ["model"], "C"),
  n("rigC", "rigging", 100, ["texC"], "D"),
];
const noFee = { percent: 0, minCents: 0 };

describe("version selection", () => {
  it("includes everything an option is built on, in pipeline order", () => {
    expect(resolveSelection(graph, ["rigC"])).toEqual(["model", "texC", "rigC"]);
  });

  it("refuses to combine side-by-side alternatives", () => {
    expect(() => resolveSelection(graph, ["texB", "texC"])).toThrow(SelectionError);
    expect(canCombine(graph, ["texB"], "texC")).toBe(false);
    expect(canCombine(graph, ["texB"], "model")).toBe(true);
  });

  it("rejects empty selections and unavailable options", () => {
    expect(() => resolveSelection(graph, [])).toThrow(SelectionError);
    expect(() => resolveSelection(graph, ["ghost"])).toThrow(SelectionError);
  });
});

describe("price", () => {
  it("is 0.75 with B's texture and 1.25 with C's", () => {
    const price = (t: string) =>
      computeQuote(graph, resolveSelection(graph, [t]), new Set(), "EUR", noFee).subtotalCents;
    expect(price("texB")).toBe(75);
    expect(price("texC")).toBe(125);
  });

  it("does not charge for what is already owned", () => {
    const q = computeQuote(graph, resolveSelection(graph, ["texC"]), new Set(["model"]), "EUR", noFee);
    expect(q.subtotalCents).toBe(75);
  });

  it("adds the platform fee on top with a floor, and none on free orders", () => {
    expect(computeFee(125, { percent: 10, minCents: 30 })).toBe(30);
    expect(computeFee(1000, { percent: 10, minCents: 30 })).toBe(100);
    expect(computeFee(0, { percent: 10, minCents: 30 })).toBe(0);
  });
});
