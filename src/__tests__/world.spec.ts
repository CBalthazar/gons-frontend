import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildEmptyScene, WORLD } from "@/world/buildEmptyScene";
import { createAvatar } from "@/world/makeAvatar";
import {
  HEADING_COUNT,
  createAvatarControls,
  headingToYaw,
} from "@/world/controls";
import { desiredCameraPosition, easeInOutCubic } from "@/world/useWorld";
import { DEFAULT_KEYMAP } from "@/world/keymap";
import { isWebGLAvailable } from "@/world/supportsWebGL";

function press(code: string, repeat = false): void {
  window.dispatchEvent(new KeyboardEvent("keydown", { code, repeat }));
}

function release(code: string): void {
  window.dispatchEvent(new KeyboardEvent("keyup", { code }));
}

describe("buildEmptyScene", () => {
  it("builds ground, boundary and empty plinths for future stands", () => {
    const { scene, ground, plinths, boundary } = buildEmptyScene();
    expect(scene.fog).toBeTruthy();
    expect(ground.name).toBe("ground");
    expect(boundary.name).toBe("boundary");
    expect(plinths).toHaveLength(WORLD.plinthCount);
    for (const plinth of plinths) {
      expect(plinth.children.length).toBeGreaterThanOrEqual(2); // base + ring
      const dist = Math.hypot(plinth.position.x, plinth.position.z);
      expect(dist).toBeCloseTo(WORLD.plinthRingRadius, 5);
    }
  });

  it("has hemisphere + directional lighting", () => {
    const { scene } = buildEmptyScene();
    const lights = scene.children.filter((o) => o instanceof THREE.Light);
    expect(lights.length).toBeGreaterThanOrEqual(2);
  });

  it("accepts a custom plinth count for future catalog stands", () => {
    expect(buildEmptyScene().plinths).toHaveLength(WORLD.plinthCount);
    expect(buildEmptyScene({ plinthCount: 5 }).plinths).toHaveLength(5);
    expect(buildEmptyScene({ plinthCount: 0 }).plinths).toHaveLength(0);
  });
});

describe("createAvatar", () => {
  it("creates an ovoid body with blob shadow", () => {
    const { group, body, setColor } = createAvatar();
    expect(group.name).toBe("player-avatar");
    expect(body.scale.y).toBeCloseTo(1.3);
    expect(group.children).toHaveLength(2);
    expect(() => setColor("#ff0000")).not.toThrow();
    expect((body.material as THREE.MeshStandardMaterial).color.getStyle()).toContain("255");
  });
});

describe("createAvatarControls", () => {
  it("moves the avatar via joystick input and clamps to the arena", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    // Pad-right (+x) strafes screen-right, which is -X (camera looks along +Z).
    controls.setJoystick({ x: 1, z: 0 });
    controls.update(1); // 1s at SPEED 5
    expect(group.position.x).toBeCloseTo(-5);
    controls.setJoystick({ x: 1, z: 0 });
    controls.update(10); // would escape without clamping
    expect(Math.hypot(group.position.x, group.position.z)).toBeLessThanOrEqual(
      WORLD.arenaRadius + 1e-6,
    );
    controls.dispose();
  });

  it("stays still without input", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    controls.update(1);
    expect(group.position.x).toBe(0);
    expect(group.position.z).toBe(0);
    controls.dispose();
  });

  it("steps the facing 45° per turn-key press (8 directions)", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    expect(HEADING_COUNT).toBe(8);
    expect(controls.getHeading()).toBe(0);

    // E turns screen-right = decreasing heading (camera looks along +Z).
    press("KeyE");
    release("KeyE");
    expect(controls.getHeading()).toBe(7);
    expect(controls.getTargetYaw()).toBeCloseTo(headingToYaw(7));

    press("KeyQ");
    release("KeyQ");
    expect(controls.getHeading()).toBe(0);
    controls.dispose();
  });

  it("wraps around after 8 steps", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    for (let i = 0; i < HEADING_COUNT; i++) {
      press("KeyE");
      release("KeyE");
    }
    expect(controls.getHeading()).toBe(0);
    expect(controls.getTargetYaw()).toBeCloseTo(0);
    controls.dispose();
  });

  it("ignores OS key-repeat: holding a turn key steps only once", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    press("KeyE");
    press("KeyE", true);
    press("KeyE", true);
    release("KeyE");
    expect(controls.getHeading()).toBe(7);
    controls.dispose();
  });

  it("moves relative to the snapped facing", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group);
    // Face +X with two screen-left turns (heading 2 = 90°), then forward
    // must go +X.
    press("KeyQ");
    release("KeyQ");
    press("KeyQ");
    release("KeyQ");
    expect(controls.getHeading()).toBe(2);
    controls.setJoystick({ x: 0, z: -1 }); // forward
    controls.update(1); // 1s at SPEED 5
    expect(group.position.x).toBeCloseTo(5, 5);
    expect(group.position.z).toBeCloseTo(0, 5);
    controls.dispose();
  });

  it("respects a custom keymap", () => {
    const { group } = createAvatar();
    const controls = createAvatarControls(group, { ...DEFAULT_KEYMAP, turnRight: "KeyT" });
    press("KeyE");
    release("KeyE");
    expect(controls.getHeading()).toBe(0); // default E unbound
    press("KeyT");
    release("KeyT");
    expect(controls.getHeading()).toBe(7);
    controls.dispose();
  });

  it("notifies heading changes and resets to spawn", () => {
    const { group } = createAvatar();
    const seen: number[] = [];
    const controls = createAvatarControls(group, { ...DEFAULT_KEYMAP }, {
      onHeadingChange: (h) => seen.push(h),
    });
    controls.setJoystick({ x: 0, z: -1 });
    controls.update(1); // walk away from spawn
    press("KeyE");
    release("KeyE");
    expect(controls.getHeading()).toBe(7);
    expect(seen).toEqual([7]);

    controls.reset();
    expect(controls.getHeading()).toBe(0);
    expect(group.position.x).toBe(0);
    expect(group.position.z).toBe(0);
    expect(group.rotation.y).toBe(0);
    expect(seen).toEqual([7, 0]);
    controls.dispose();
  });
});

describe("camera glide helpers", () => {
  it("eases in-out between 0 and 1", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25); // slow start
    expect(easeInOutCubic(0.75)).toBeGreaterThan(0.75); // fast finish into stop
  });

  it("places the camera behind the facing", () => {
    const behind = desiredCameraPosition(0, 0, headingToYaw(0));
    expect(behind.x).toBeCloseTo(0);
    expect(behind.z).toBeCloseTo(-9);
    expect(behind.y).toBeCloseTo(6.5);

    const turned = desiredCameraPosition(0, 0, headingToYaw(2)); // facing +X
    expect(turned.x).toBeCloseTo(-9);
    expect(turned.z).toBeCloseTo(0);
  });
});

describe("isWebGLAvailable", () => {
  it("returns a boolean without throwing", () => {
    expect(typeof isWebGLAvailable()).toBe("boolean");
  });
});
