<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  disposeLoadedModel,
  loadModel,
  ModelLoadError,
  type LoadedModel,
} from "@/world/loadModel";
import AppSpinner from "@/components/commons/feedback/AppSpinner.vue";
import AppEmptyState from "@/components/commons/feedback/AppEmptyState.vue";
import AppButton from "@/components/commons/buttons/AppButton.vue";

const props = withDefaults(
  defineProps<{
    src: string;
    /** File format of `src` (glb, gltf, obj, fbx, stl, ply, dae, 3mf). */
    format?: string;
    autoRotate?: boolean;
    targetHeight?: number;
  }>(),
  { format: "glb", autoRotate: true, targetHeight: 1.6 },
);

const emit = defineEmits<{
  loaded: [info: { triangleCount: number }];
  error: [error: ModelLoadError];
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const loading = ref(true);
const progress = ref(0);
const loadError = ref<string | null>(null);
const warnings = ref<string[]>([]);

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let controls: OrbitControls | null = null;
let current: LoadedModel | null = null;
let aborter: AbortController | null = null;
let resizeObserver: ResizeObserver | null = null;
let windowResizeHandler: (() => void) | null = null;
let disposed = false;

function teardownScene(): void {
  if (current) {
    disposeLoadedModel(current.object);
    scene?.remove(current.object);
    current = null;
  }
}

async function show(src: string): Promise<void> {
  if (!canvasRef.value || !renderer || !controls) return;
  aborter?.abort();
  aborter = new AbortController();
  teardownScene();
  loading.value = true;
  loadError.value = null;
  warnings.value = [];
  progress.value = 0;

  try {
    const model = await loadModel(src, {
      format: props.format,
      signal: aborter.signal,
      onProgress: (loaded, total) => {
        progress.value = total > 0 ? Math.round((loaded / total) * 100) : 0;
      },
    });
    if (disposed || aborter.signal.aborted) {
      disposeLoadedModel(model.object);
      return;
    }
    current = model;
    scene?.add(model.object);
    warnings.value = model.warnings;
    loading.value = false;
    canvasRef.value?.setAttribute("data-loaded", "true");
    emit("loaded", { triangleCount: model.triangleCount });
  } catch (err) {
    if (disposed) return;
    if (err instanceof ModelLoadError && err.kind === "aborted") return;
    const message =
      err instanceof ModelLoadError ? err.message : "Could not display this model.";
    loadError.value = message;
    loading.value = false;
    emit("error", err instanceof ModelLoadError ? err : new ModelLoadError("parse", message));
  }
}

// Scene handle kept alongside the renderer (created once in onMounted).
function frameTarget(): number {
  return props.targetHeight * 0.45;
}

onMounted(() => {
  if (!canvasRef.value) {
    loadError.value = "Could not start the 3D renderer on this device.";
    loading.value = false;
    return;
  }
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvasRef.value, antialias: true, alpha: true });
  } catch {
    loadError.value = "Could not start the 3D renderer on this device.";
    loading.value = false;
    return;
  }

  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa5b1, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(4, 6, 3);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 200);
  const distance = props.targetHeight * 2.4;
  camera.position.set(distance * 0.7, props.targetHeight * 0.8, distance);

  controls = new OrbitControls(camera, canvasRef.value);
  controls.target.set(0, frameTarget(), 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = props.autoRotate;
  controls.autoRotateSpeed = 1.2;
  controls.minDistance = distance * 0.4;
  controls.maxDistance = distance * 3;

  const resize = () => {
    const parent = canvasRef.value?.parentElement;
    const width = parent?.clientWidth || canvasRef.value?.clientWidth || 1;
    const height = parent?.clientHeight || canvasRef.value?.clientHeight || 1;
    renderer?.setSize(width, height, false);
    renderer?.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  if (typeof ResizeObserver !== "undefined" && canvasRef.value.parentElement) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvasRef.value.parentElement);
  } else {
    window.addEventListener("resize", resize);
    resizeObserver = null;
    windowResizeHandler = resize;
  }

  renderer.setAnimationLoop(() => {
    if (disposed) return;
    controls?.update();
    if (renderer && scene) renderer.render(scene, camera);
  });

  watch(
    () => props.src,
    (next) => void show(next),
  );
  void show(props.src);
});

onUnmounted(() => {
  disposed = true;
  aborter?.abort();
  renderer?.setAnimationLoop(null);
  teardownScene();
  controls?.dispose();
  resizeObserver?.disconnect();
  if (windowResizeHandler) window.removeEventListener("resize", windowResizeHandler);
  scene?.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      (mesh.geometry as THREE.BufferGeometry)?.dispose();
    }
  });
  renderer?.dispose();
  renderer = null;
  scene = null;
});

function retry(): void {
  if (props.src) void show(props.src);
}
</script>

<template>
  <div class="relative h-full w-full overflow-hidden">
    <canvas
      ref="canvasRef"
      class="block h-full w-full touch-none"
      aria-label="3D model viewer"
      data-testid="model-viewer-canvas"
    />
    <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-white/60">
      <AppSpinner :label="progress > 0 ? `Loading model… ${progress}%` : 'Loading model…'" />
    </div>
    <div v-else-if="loadError" class="absolute inset-0 flex items-center justify-center p-4">
      <AppEmptyState title="Model unavailable" :message="loadError">
        <template #actions>
          <AppButton size="sm" @click="retry">Retry</AppButton>
        </template>
      </AppEmptyState>
    </div>
    <p
      v-else-if="warnings.length > 0"
      class="absolute bottom-2 left-1/2 max-w-full -translate-x-1/2 truncate rounded-full bg-black/50 px-3 py-1 text-[11px] text-white"
      :title="warnings.join('\n')"
    >
      {{ warnings[0] }}
    </p>
  </div>
</template>
