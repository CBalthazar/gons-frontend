import { onUnmounted, ref, type Ref } from "vue";
import type { MoveInput } from "@/world/controls";

export interface JoystickPad {
  padRef: Ref<HTMLDivElement | null>;
  knob: Ref<{ x: number; y: number }>;
  onPadDown: (e: PointerEvent) => void;
  onPadMove: (e: PointerEvent) => void;
  onPadUp: (e: PointerEvent) => void;
}

/**
 * Touch joystick pad: tracks a pointer drag inside the pad zone and emits
 * clamped -1..1 movement input. Pure UI state — the consumer forwards input
 * to the world handle via `onMove`.
 */
export function useJoystickPad(onMove: (input: MoveInput) => void): JoystickPad {
  const padRef = ref<HTMLDivElement | null>(null);
  const knob = ref({ x: 0, y: 0 });
  let padPointerId: number | null = null;
  let mounted = true;

  onUnmounted(() => {
    mounted = false;
  });

  function padCenter(): { x: number; y: number; r: number } {
    const el = padRef.value;
    if (!el) return { x: 0, y: 0, r: 1 };
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 };
  }

  function onPadDown(e: PointerEvent): void {
    padPointerId = e.pointerId;
    // Optional: keeps pointer tracking on touch devices; absent in some
    // event sources (synthetic events, jsdom) where moves still work.
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    onPadMove(e);
  }

  function onPadMove(e: PointerEvent): void {
    if (!mounted || padPointerId !== e.pointerId) return;
    const { x, y, r } = padCenter();
    const dx = (e.clientX - x) / r;
    const dy = (e.clientY - y) / r;
    const len = Math.hypot(dx, dy) || 1;
    const cl = Math.min(1, len);
    knob.value = { x: (dx / len) * cl * 32, y: (dy / len) * cl * 32 };
    onMove({ x: (dx / len) * cl, z: (dy / len) * cl });
  }

  function onPadUp(e: PointerEvent): void {
    if (padPointerId !== e.pointerId) return;
    padPointerId = null;
    knob.value = { x: 0, y: 0 };
    onMove({ x: 0, z: 0 });
  }

  return { padRef, knob, onPadDown, onPadMove, onPadUp };
}
