import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useJoystickPad } from "@/composables/useJoystickPad";
import type { MoveInput } from "@/world/controls";

function mountPad(onMove: (input: MoveInput) => void) {
  return mount(
    defineComponent({
      setup() {
        const pad = useJoystickPad(onMove);
        return () =>
          h(
            "div",
            {
              ref: pad.padRef,
              onPointerdown: pad.onPadDown,
              onPointermove: pad.onPadMove,
              onPointerup: pad.onPadUp,
              onPointercancel: pad.onPadUp,
            },
            h("div"),
          );
      },
    }),
  );
}

function padEvent(type: string, init: PointerEventInit = {}): PointerEvent {
  return new PointerEvent(type, { bubbles: true, pointerId: 7, ...init });
}

describe("useJoystickPad", () => {
  it("emits clamped movement input while dragging", () => {
    const onMove = vi.fn();
    const wrapper = mountPad(onMove);
    const pad = wrapper.element as HTMLElement;
    vi.spyOn(pad, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    pad.dispatchEvent(padEvent("pointerdown", { clientX: 50, clientY: 50 }));
    // Drag to the right edge: full strafe right.
    pad.dispatchEvent(padEvent("pointermove", { clientX: 100, clientY: 50 }));
    const calls = onMove.mock.calls;
    const last = calls[calls.length - 1]?.[0] as MoveInput;
    expect(last.x).toBeCloseTo(1);
    expect(last.z).toBeCloseTo(0);

    // Drag far outside: input stays clamped to -1..1.
    pad.dispatchEvent(padEvent("pointermove", { clientX: 500, clientY: 50 }));
    const allCalls = onMove.mock.calls;
    const clamped = allCalls[allCalls.length - 1]?.[0] as MoveInput;
    expect(Math.abs(clamped.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(clamped.z)).toBeLessThanOrEqual(1);
  });

  it("resets to zero on release", () => {
    const onMove = vi.fn();
    const wrapper = mountPad(onMove);
    const pad = wrapper.element as HTMLElement;
    vi.spyOn(pad, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    pad.dispatchEvent(padEvent("pointerdown", { clientX: 50, clientY: 50 }));
    pad.dispatchEvent(padEvent("pointerup", { clientX: 80, clientY: 50 }));
    expect(onMove).toHaveBeenLastCalledWith({ x: 0, z: 0 });
  });

  it("ignores moves from other pointers", () => {
    const onMove = vi.fn();
    const wrapper = mountPad(onMove);
    const pad = wrapper.element as HTMLElement;
    pad.dispatchEvent(padEvent("pointermove", { pointerId: 99, clientX: 100, clientY: 50 }));
    expect(onMove).not.toHaveBeenCalled();
  });
});
