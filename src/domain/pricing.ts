import { STAGES, type Contribution, type Quote, type Stage } from "@/types/model";

/**
 * Client-side mirror of backend/src/modules/catalog/pricing.ts. The backend is the source of
 * truth for what a buyer pays (checkout re-prices everything); this module drives the picker UI
 * (what is included, which alternatives conflict) and the mock backend.
 */

type Node = Pick<Contribution, "id" | "stage" | "priceCents" | "parentIds"> & { authorId: string };

const byId = (list: Node[]): Map<string, Node> => new Map(list.map((n) => [n.id, n]));

export const toNodes = (contributions: Contribution[]): Node[] =>
  contributions.map((c) => ({
    id: c.id,
    stage: c.stage,
    priceCents: c.priceCents,
    parentIds: c.parentIds,
    authorId: c.author.id,
  }));

/** `id` plus everything it is built on. Unknown ids (or unpublished bases) yield an empty set. */
export function closure(nodes: Map<string, Node>, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (seen.has(cur)) continue;
    const node = nodes.get(cur);
    if (!node) return new Set();
    seen.add(cur);
    stack.push(...node.parentIds);
  }
  return seen;
}

export class SelectionError extends Error {}

const exclusive = (s: Stage): boolean => s !== "other";

/** Everything to deliver for the chosen targets, sorted by pipeline stage. Throws SelectionError on conflicts. */
export function resolveSelection(list: Node[], targetIds: string[]): string[] {
  const nodes = byId(list);
  if (targetIds.length === 0) throw new SelectionError("Select at least one option");
  const selected = new Set<string>();
  for (const t of targetIds) {
    const c = closure(nodes, t);
    if (c.size === 0) throw new SelectionError("A selected option is not available");
    c.forEach((id) => selected.add(id));
  }
  const ids = [...selected];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = nodes.get(ids[i]!)!;
      const b = nodes.get(ids[j]!)!;
      if (a.stage !== b.stage || !exclusive(a.stage)) continue;
      if (!closure(nodes, a.id).has(b.id) && !closure(nodes, b.id).has(a.id))
        throw new SelectionError(`Two alternative "${a.stage}" options cannot be combined`);
    }
  }
  return ids.sort((x, y) => STAGES.indexOf(nodes.get(x)!.stage) - STAGES.indexOf(nodes.get(y)!.stage));
}

/** Whether picking `candidateId` on top of `pickedIds` is allowed (used to disable conflicting options). */
export function canCombine(list: Node[], pickedIds: string[], candidateId: string): boolean {
  try {
    resolveSelection(list, [...pickedIds, candidateId]);
    return true;
  } catch {
    return false;
  }
}

export interface FeeConfig {
  percent: number;
  minCents: number;
}

export function computeFee(subtotalCents: number, cfg: FeeConfig): number {
  if (subtotalCents <= 0) return 0;
  return Math.max(cfg.minCents, Math.round((subtotalCents * cfg.percent) / 100));
}

export function computeQuote(
  list: Node[],
  selectedIds: string[],
  ownedIds: Set<string>,
  currency: string,
  fee: FeeConfig,
): Quote {
  const nodes = byId(list);
  const lines = selectedIds.map((id) => {
    const n = nodes.get(id)!;
    const owned = ownedIds.has(id) || n.priceCents === 0;
    return {
      contributionId: id,
      priceCents: n.priceCents,
      authorId: n.authorId,
      owned,
      chargedCents: owned ? 0 : n.priceCents,
    };
  });
  const subtotalCents = lines.reduce((s, l) => s + l.chargedCents, 0);
  const platformFeeCents = computeFee(subtotalCents, fee);
  return { currency, lines, subtotalCents, platformFeeCents, totalCents: subtotalCents + platformFeeCents };
}

export function formatPrice(cents: number, currency: string, freeLabel = "Free"): string {
  if (cents === 0) return freeLabel;
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
}
