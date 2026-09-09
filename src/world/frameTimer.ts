import * as THREE from "three";

export interface FrameTimer {
  /** Advances the timer. Must be called once per frame, before getDelta(). */
  update: () => void;
  /** Seconds since the last update(). Always 0 if update() wasn't called. */
  getDelta: () => number;
  /** Re-anchors the timer so the next delta collapses (use on resume). */
  reset: () => void;
  dispose: () => void;
}

/**
 * THREE.Timer usage contract in one place: unlike the deprecated Clock,
 * Timer.getDelta() only reflects the last update() call — reading it without
 * updating yields 0 forever (which once froze all avatar movement).
 */
export function createFrameTimer(): FrameTimer {
  const timer = new THREE.Timer();
  return {
    update: () => {
      timer.update();
    },
    getDelta: () => timer.getDelta(),
    reset: () => {
      timer.reset();
    },
    dispose: () => {
      timer.dispose();
    },
  };
}
