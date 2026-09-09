import { describe, expect, it } from "vitest";
import { createFrameTimer } from "@/world/frameTimer";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("createFrameTimer", () => {
  it("returns 0 until update() is called (Timer contract)", () => {
    const clock = createFrameTimer();
    expect(clock.getDelta()).toBe(0);
    clock.dispose();
  });

  it("measures elapsed time after update()", async () => {
    const clock = createFrameTimer();
    clock.update();
    await sleep(30);
    clock.update();
    expect(clock.getDelta()).toBeGreaterThan(0);
    clock.dispose();
  });

  it("collapses the next delta after reset() (pause/resume)", async () => {
    const clock = createFrameTimer();
    clock.update();
    await sleep(50);
    clock.reset();
    clock.update();
    // Reset re-anchors the timer: the 50ms gap must not leak into gameplay.
    expect(clock.getDelta()).toBeLessThan(0.02);
    clock.dispose();
  });
});
