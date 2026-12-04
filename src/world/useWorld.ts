import * as THREE from "three";
import { buildEmptyScene } from "@/world/buildEmptyScene";
import { createAvatar } from "@/world/makeAvatar";
import { createAvatarControls, type MoveInput } from "@/world/controls";
import { DEFAULT_KEYMAP, type Keymap } from "@/world/keymap";
import { createFrameTimer } from "@/world/frameTimer";

export interface WorldHandle {
  setJoystick: (input: MoveInput) => void;
  setPaused: (paused: boolean) => void;
  /** Instantly restores avatar + camera to the spawn view (no glide). */
  resetView: () => void;
  dispose: () => void;
}

const CAMERA_HEIGHT = 6.5;
const CAMERA_DISTANCE = 9;
/**
 * Glide duration for facing changes. ~0.35s cubic ease-in-out: responsive
 * yet smooth, and O(1) per frame so it stays cheap with heavy models loaded.
 */
const CAMERA_GLIDE_SECONDS = 0.35;

/** Cubic ease-in-out: slow start, fast middle, gentle stop. */
export function easeInOutCubic(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Desired camera position: behind the avatar's facing at fixed height/distance. */
export function desiredCameraPosition(
  avatarX: number,
  avatarZ: number,
  targetYaw: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  out.set(
    avatarX - Math.sin(targetYaw) * CAMERA_DISTANCE,
    CAMERA_HEIGHT,
    avatarZ - Math.cos(targetYaw) * CAMERA_DISTANCE,
  );
  return out;
}

/**
 * Boots the default empty scene on a canvas: renderer, camera, avatar,
 * controls and the render loop. Returns null when WebGL init fails.
 * The keymap object is read live, so rebinding applies without re-init.
 */
export function initWorld(
  canvas: HTMLCanvasElement,
  keymapOverride?: Keymap,
  options: {
    onHeadingChange?: (heading: number) => void;
    onPosition?: (x: number, z: number) => void;
  } = {},
): WorldHandle | null {
  const keymap = keymapOverride ?? { ...DEFAULT_KEYMAP };

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }

  const { scene } = buildEmptyScene();
  const avatar = createAvatar();
  scene.add(avatar.group);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);

  const controls = createAvatarControls(avatar.group, keymap, {
    onHeadingChange: options.onHeadingChange,
  });
  const clock = createFrameTimer();
  let paused = false;
  let disposed = false;
  let resizeObserver: ResizeObserver | null = null;

  // Camera glide state: rebased whenever the snapped facing changes.
  const glideFrom = new THREE.Vector3();
  const desired = new THREE.Vector3();
  let glideT = 1;
  let lastYaw = controls.getTargetYaw();
  desiredCameraPosition(0, 0, lastYaw, glideFrom);
  camera.position.copy(glideFrom);

  function resize(): void {
    const parent = canvas.parentElement;
    const width = parent?.clientWidth || canvas.clientWidth || 1;
    const height = parent?.clientHeight || canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();
  if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement);
  } else {
    window.addEventListener("resize", resize);
  }

  renderer.setAnimationLoop(() => {
    if (paused || disposed) return;
    // Timer requires update() before getDelta() — without it dt is 0 forever.
    clock.update();
    const dt = Math.min(clock.getDelta(), 0.05);
    controls.update(dt);
    options.onPosition?.(avatar.group.position.x, avatar.group.position.z);
    // Third-person camera: glides behind the snapped facing on turns
    // (ease-in-out), tracks translation tightly otherwise.
    const targetYaw = controls.getTargetYaw();
    if (targetYaw !== lastYaw) {
      glideFrom.copy(camera.position);
      glideT = 0;
      lastYaw = targetYaw;
    }
    desiredCameraPosition(
      avatar.group.position.x,
      avatar.group.position.z,
      targetYaw,
      desired,
    );
    if (glideT < 1) {
      glideT = Math.min(1, glideT + dt / CAMERA_GLIDE_SECONDS);
      camera.position.lerpVectors(glideFrom, desired, easeInOutCubic(glideT));
    } else {
      camera.position.lerp(desired, Math.min(1, dt * 10));
    }
    camera.lookAt(avatar.group.position.x, 1, avatar.group.position.z);
    renderer.render(scene, camera);
  });

  function dispose(): void {
    disposed = true;
    renderer.setAnimationLoop(null);
    controls.dispose();
    clock.dispose();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[];
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
    });
    renderer.dispose();
  }

  return {
    setJoystick: (input) => controls.setJoystick(input),
    setPaused: (value) => {
      paused = value;
      // Re-anchor so the paused interval doesn't leak into the next delta.
      if (!value) clock.reset();
    },
    resetView: () => {
      controls.reset();
      // Snap (don't glide): a reset should feel instant.
      lastYaw = controls.getTargetYaw();
      glideT = 1;
      desiredCameraPosition(
        avatar.group.position.x,
        avatar.group.position.z,
        lastYaw,
        desired,
      );
      camera.position.copy(desired);
      camera.lookAt(avatar.group.position.x, 1, avatar.group.position.z);
    },
    dispose,
  };
}
