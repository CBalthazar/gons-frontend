import { describe, expect, it } from "vitest";
import {
  DEFAULT_KEYMAP,
  findKeyConflict,
  guessLayoutFromLocale,
  isValidKeymap,
  resolveKeyLabel,
} from "@/world/keymap";

describe("keymap defaults", () => {
  it("binds WASD + Q/E turns on physical positions", () => {
    expect(DEFAULT_KEYMAP).toMatchObject({
      forward: "KeyW",
      back: "KeyS",
      strafeLeft: "KeyA",
      strafeRight: "KeyD",
      turnLeft: "KeyQ",
      turnRight: "KeyE",
    });
  });
});

describe("resolveKeyLabel", () => {
  it("labels physical positions per layout", () => {
    expect(resolveKeyLabel("KeyW", "qwerty")).toBe("W");
    expect(resolveKeyLabel("KeyW", "azerty")).toBe("Z");
    expect(resolveKeyLabel("KeyQ", "qwerty")).toBe("Q");
    expect(resolveKeyLabel("KeyQ", "azerty")).toBe("A");
    expect(resolveKeyLabel("KeyE", "azerty")).toBe("E");
  });

  it("falls back gracefully for unknown codes", () => {
    expect(resolveKeyLabel("KeyT", "qwerty")).toBe("T");
  });
});

describe("guessLayoutFromLocale", () => {
  it("maps French locales to AZERTY, others to QWERTY", () => {
    expect(guessLayoutFromLocale("fr-FR")).toBe("azerty");
    expect(guessLayoutFromLocale("fr")).toBe("azerty");
    expect(guessLayoutFromLocale("en-US")).toBe("qwerty");
    expect(guessLayoutFromLocale("")).toBe("qwerty");
  });
});

describe("findKeyConflict", () => {
  it("detects duplicate bindings", () => {
    expect(findKeyConflict(DEFAULT_KEYMAP, "forward", "KeyS")).toBe("back");
  });

  it("treats arrow keys as reserved", () => {
    expect(findKeyConflict(DEFAULT_KEYMAP, "forward", "ArrowUp")).toBe("arrows");
  });

  it("allows keeping the current binding", () => {
    expect(findKeyConflict(DEFAULT_KEYMAP, "forward", "KeyW")).toBeNull();
    expect(findKeyConflict(DEFAULT_KEYMAP, "forward", "KeyT")).toBeNull();
  });
});

describe("isValidKeymap", () => {
  it("validates stored keymaps", () => {
    expect(isValidKeymap(DEFAULT_KEYMAP)).toBe(true);
    expect(isValidKeymap({ forward: "KeyW" })).toBe(false);
    expect(isValidKeymap(null)).toBe(false);
    expect(isValidKeymap("nope")).toBe(false);
  });
});
