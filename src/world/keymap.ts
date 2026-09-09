/**
 * Key bindings for the 3D world: actions, per-layout defaults,
 * layout detection and label resolution.
 *
 * Bindings are stored as physical `KeyboardEvent.code` strings so the same
 * defaults work on any layout — only the *displayed labels* change.
 * Arrow keys are hardwired alternates and always active.
 */

export type WorldAction =
  | "forward"
  | "back"
  | "strafeLeft"
  | "strafeRight"
  | "turnLeft"
  | "turnRight";

export type KeyboardLayout = "auto" | "qwerty" | "azerty";

export type Keymap = Record<WorldAction, string>;

export const WORLD_ACTIONS: WorldAction[] = [
  "forward",
  "back",
  "strafeLeft",
  "strafeRight",
  "turnLeft",
  "turnRight",
];

export const ACTION_LABELS: Record<WorldAction, string> = {
  forward: "Move forward",
  back: "Move backward",
  strafeLeft: "Strafe left",
  strafeRight: "Strafe right",
  turnLeft: "Turn left (45°)",
  turnRight: "Turn right (45°)",
};

/** Defaults are physical positions (WASD shape + Q/E turns). */
export const DEFAULT_KEYMAP: Keymap = {
  forward: "KeyW",
  back: "KeyS",
  strafeLeft: "KeyA",
  strafeRight: "KeyD",
  turnLeft: "KeyQ",
  turnRight: "KeyE",
};

/** Arrow-key alternates, always active and not rebindable. */
export const ARROW_ALTERNATES: Partial<Keymap> = {
  forward: "ArrowUp",
  back: "ArrowDown",
  strafeLeft: "ArrowLeft",
  strafeRight: "ArrowRight",
};

const QWERTY_LABELS: Record<string, string> = {
  KeyW: "W",
  KeyA: "A",
  KeyS: "S",
  KeyD: "D",
  KeyQ: "Q",
  KeyE: "E",
  KeyZ: "Z",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Space: "Space",
};

const AZERTY_LABELS: Record<string, string> = {
  KeyW: "Z",
  KeyA: "Q",
  KeyS: "S",
  KeyD: "D",
  KeyQ: "A",
  KeyE: "E",
  KeyZ: "W",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Space: "Espace",
};

export type ResolvedLayout = Exclude<KeyboardLayout, "auto">;

let cachedLayoutMap: Map<string, string> | null | undefined;

/** Best-effort detection of the user's physical keyboard layout. */
export async function detectKeyboardLayout(): Promise<ResolvedLayout> {
  // Chromium: exact detection via the Keyboard API (code -> printed char).
  try {
    const keyboard = (
      navigator as Navigator & {
        keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> };
      }
    ).keyboard;
    if (keyboard?.getLayoutMap) {
      if (cachedLayoutMap === undefined) {
        cachedLayoutMap = await keyboard.getLayoutMap().catch(() => null);
      }
      const charForA = cachedLayoutMap?.get("KeyA")?.toLowerCase();
      if (charForA) return charForA === "q" ? "azerty" : "qwerty";
    }
  } catch {
    // Fall through to the locale heuristic below.
  }
  // Fallback: locale heuristic (French-speaking locales default to AZERTY).
  const locale = (navigator.language || "").toLowerCase();
  return locale.startsWith("fr") ? "azerty" : "qwerty";
}

/** Synchronous fallback used before detection resolves (or when unavailable). */
export function guessLayoutFromLocale(locale = ""): ResolvedLayout {
  return locale.toLowerCase().startsWith("fr") ? "azerty" : "qwerty";
}

/** Human-readable label for a physical code in the given layout. */
export function resolveKeyLabel(code: string, layout: ResolvedLayout): string {
  const table = layout === "azerty" ? AZERTY_LABELS : QWERTY_LABELS;
  return table[code] ?? code.replace(/^Key/, "").replace(/^Arrow/, "");
}

/**
 * Returns the name of the action already using `code`, or null.
 * Arrow alternates count as taken (they cannot be rebound over).
 */
export function findKeyConflict(
  keymap: Keymap,
  action: WorldAction,
  code: string,
): WorldAction | "arrows" | null {
  for (const other of WORLD_ACTIONS) {
    if (other !== action && keymap[other] === code) return other;
  }
  if (Object.values(ARROW_ALTERNATES).includes(code as WorldAction)) return "arrows";
  return null;
}

export function isValidKeymap(value: unknown): value is Keymap {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return WORLD_ACTIONS.every((action) => typeof record[action] === "string");
}
