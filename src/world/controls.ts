import * as THREE from "three";
import { WORLD } from "./buildEmptyScene";
import { ARROW_ALTERNATES, DEFAULT_KEYMAP, type Keymap } from "./keymap";

export interface MoveInput {
  x: number; // strafe: -1 (left) .. 1 (right), facing-relative
  z: number; // forward: -1 .. 1 (facing-relative, -1 = forward)
}

/** 8 discrete facings; keyboard turning snaps between them (45° steps). */
export const HEADING_COUNT = 8;
export const STEP_ANGLE = (Math.PI * 2) / HEADING_COUNT;

const SPEED = 5; // world units per second
const TURN_EASE_RATE = 14; // avatar yaw ease toward the snapped heading

export function headingToYaw(heading: number): number {
  return heading * STEP_ANGLE;
}

export interface AvatarControls {
  update: (dt: number) => void;
  setJoystick: (input: MoveInput) => void;
  getHeading: () => number;
  getTargetYaw: () => number;
  /** Restores the avatar to the origin facing north; notifies via onHeadingChange. */
  reset: () => void;
  dispose: () => void;
}

export interface AvatarControlsOptions {
  /** Called whenever the snapped heading changes (steps and reset). */
  onHeadingChange?: (heading: number) => void;
}

/**
 * Keyboard (rebindable + arrows) + touch joystick movement for the avatar.
 * Translation is relative to the snapped facing; Q/E-style turn keys step
 * the facing 45° per physical key press (OS key-repeat never steps).
 * The avatar yaw eases toward the snapped heading (~0.15s feel).
 * Listens on window; call dispose() to remove listeners.
 */
export function createAvatarControls(
  avatar: THREE.Group,
  keymapOverride?: Keymap,
  options?: AvatarControlsOptions,
): AvatarControls {
  const keymap: Keymap = keymapOverride ?? { ...DEFAULT_KEYMAP };
  const keys = new Set<string>();
  const joystick: MoveInput = { x: 0, z: 0 };
  let heading = 0;

  function step(delta: number): void {
    heading =
      (((heading + delta) % HEADING_COUNT) + HEADING_COUNT) % HEADING_COUNT;
    options?.onHeadingChange?.(heading);
  }

  function onKeyDown(e: KeyboardEvent): void {
    // Single step per physical press: holding a turn key must not keep turning.
    if (!e.repeat) {
      if (e.code === keymap.turnLeft) step(1);
      else if (e.code === keymap.turnRight) step(-1);
    }
    keys.add(e.code);
  }
  function onKeyUp(e: KeyboardEvent): void {
    keys.delete(e.code);
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  function held(action: keyof Keymap): boolean {
    if (keys.has(keymap[action])) return true;
    const arrow = ARROW_ALTERNATES[action];
    return arrow !== undefined && keys.has(arrow);
  }

  function keyboardInput(): MoveInput {
    const left = held("strafeLeft");
    const right = held("strafeRight");
    const up = held("forward");
    const down = held("back");
    return {
      // NOTE: the follow camera looks along +Z, so screen-right is -X.
      // +x input therefore strafes screen-left, and the joystick is
      // negated on the way in (see setJoystick) to keep drag-right = right.
      x: (left ? 1 : 0) - (right ? 1 : 0) + joystick.x,
      z: (down ? 1 : 0) - (up ? 1 : 0) + joystick.z,
    };
  }

  /** Shortest-path ease of the avatar yaw toward the snapped heading. */
  function easeYaw(dt: number): void {
    const target = headingToYaw(heading);
    let delta = target - avatar.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    avatar.rotation.y += delta * Math.min(1, dt * TURN_EASE_RATE);
  }

  /** Frame update: ease yaw, then translate relative to the snapped facing. */
  function update(dt: number): void {
    easeYaw(dt);

    const input = keyboardInput();
    const length = Math.hypot(input.x, input.z);
    if (length < 0.01) return;

    const nx = input.x / Math.max(1, length);
    const nz = input.z / Math.max(1, length);

    // Facing-relative basis at the *snapped* heading (crisp, grid-like feel).
    // Facing vector F(yaw) = (sin, cos); right vector R = (cos, -sin).
    // Input -z = forward, +x = screen-left (camera looks along +Z).
    const yaw = headingToYaw(heading);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const worldX = -nz * sin + nx * cos;
    const worldZ = -nz * cos - nx * sin;

    avatar.position.x += worldX * SPEED * dt;
    avatar.position.z += worldZ * SPEED * dt;

    const dist = Math.hypot(avatar.position.x, avatar.position.z);
    if (dist > WORLD.arenaRadius) {
      avatar.position.x *= WORLD.arenaRadius / dist;
      avatar.position.z *= WORLD.arenaRadius / dist;
    }
  }

  function setJoystick(input: MoveInput): void {
    // Negated: pad-right (+x) must strafe screen-right (-X, see above).
    joystick.x = -Math.max(-1, Math.min(1, input.x));
    joystick.z = Math.max(-1, Math.min(1, input.z));
  }

  function dispose(): void {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    keys.clear();
  }

  function reset(): void {
    keys.clear();
    joystick.x = 0;
    joystick.z = 0;
    avatar.position.set(0, 0, 0);
    avatar.rotation.y = 0;
    if (heading !== 0) {
      heading = 0;
      options?.onHeadingChange?.(heading);
    }
  }

  return {
    update,
    setJoystick,
    getHeading: () => heading,
    getTargetYaw: () => headingToYaw(heading),
    reset,
    dispose,
  };
}
