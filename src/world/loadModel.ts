import * as THREE from "three";
import { parseModel } from "@/world/parsers";

export type ModelLoadErrorKind = "network" | "parse" | "oversize" | "aborted";

export class ModelLoadError extends Error {
  readonly kind: ModelLoadErrorKind;
  constructor(kind: ModelLoadErrorKind, message: string) {
    super(message);
    this.name = "ModelLoadError";
    this.kind = kind;
  }
}

export interface LoadModelOptions {
  /** Hard cap on download size (DoS guard for hostile/oversized files). */
  maxBytes?: number;
  /** Warn-only triangle budget; exceeded counts are reported, not rejected. */
  warnTriangles?: number;
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
  /** File format of the model (glb, gltf, obj, fbx, stl, ply, dae, 3mf). Defaults to glb. */
  format?: string;
}

export interface LoadedModel {
  /** Normalized scene root (centered, scaled, grounded — see normalizeModel). */
  object: THREE.Group;
  triangleCount: number;
  warnings: string[];
}

export const DEFAULT_MAX_MODEL_BYTES = 50 * 1024 * 1024;
export const DEFAULT_WARN_TRIANGLES = 500_000;

/**
 * Centers `object` on the origin (XZ), clamps its base to y=0 and uniformly
 * scales it so its height equals `targetHeight`. Authoring units vary wildly
 * (mm to km) — without this, models land off-plinth or invisible.
 * Pure scene-graph math: renderer-free and unit-testable.
 */
export function normalizeModel(object: THREE.Object3D, targetHeight = 1.6): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());

  // Uniform scale first (around the origin), then re-measure: scaling after
  // translating would move the object again since scale applies to children.
  if (size.y > 1e-6) {
    object.scale.multiplyScalar(targetHeight / size.y);
  }

  const scaled = new THREE.Box3().setFromObject(object);
  const center = scaled.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;

  const grounded = new THREE.Box3().setFromObject(object);
  object.position.y -= grounded.min.y;

  return object;
}

/** Counts rendered triangles (indexed and non-indexed geometry). */
export function countTriangles(root: THREE.Object3D): number {
  let total = 0;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
    if (!geometry) return;
    const position = geometry.getAttribute("position");
    if (!position) return;
    total += geometry.index
      ? geometry.index.count / 3
      : position.count / 3;
  });
  return Math.floor(total);
}

/** Deep-disposes a loaded scene: geometries, materials and textures. */
export function disposeLoadedModel(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
    geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const mat = material as THREE.Material & {
        map?: THREE.Texture | null;
        normalMap?: THREE.Texture | null;
        roughnessMap?: THREE.Texture | null;
        metalnessMap?: THREE.Texture | null;
        emissiveMap?: THREE.Texture | null;
        aoMap?: THREE.Texture | null;
      };
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.roughnessMap?.dispose();
      mat.metalnessMap?.dispose();
      mat.emissiveMap?.dispose();
      mat.aoMap?.dispose();
      mat.dispose();
    }
  });
}

function toAbortError(): ModelLoadError {
  return new ModelLoadError("aborted", "Model loading was cancelled.");
}

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

/**
 * Loads a model file (glb, gltf, obj, fbx, stl, ply, dae, 3mf) into a normalized group.
 * No DRACO/KTX2 decoders: compressed glTF is not supported.
 */
export async function loadModel(
  url: string,
  options: LoadModelOptions = {},
): Promise<LoadedModel> {
  const {
    maxBytes = DEFAULT_MAX_MODEL_BYTES,
    warnTriangles = DEFAULT_WARN_TRIANGLES,
    onProgress,
    signal,
    format = "glb",
  } = options;

  if (signal?.aborted) {
    throw new ModelLoadError("aborted", "Model loading was cancelled.");
  }

  let response: Response;
  try {
    // fetch() only rejects on network failure or abort — never on HTTP errors.
    response = await fetch(url, { signal });
  } catch (err) {
    if (isAbort(err)) throw toAbortError();
    throw new ModelLoadError("network", `Could not download the model file. (${url})`);
  }
  if (!response.ok) {
    throw new ModelLoadError(
      "network",
      `Could not download the model file (HTTP ${response.status}).`,
    );
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await readWithProgress(response, maxBytes, onProgress, signal);
  } catch (err) {
    if (err instanceof ModelLoadError) throw err; // oversize passes through
    if (isAbort(err)) throw toAbortError();
    throw new ModelLoadError("network", `Download interrupted. (${url})`);
  }

  let parsed: THREE.Object3D;
  try {
    parsed = await parseModel(format, buffer, url.slice(0, url.lastIndexOf("/") + 1));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new ModelLoadError("parse", `Could not parse the model file: ${message}`);
  }

  const object = new THREE.Group();
  object.add(parsed);
  normalizeModel(object);

  const triangleCount = countTriangles(object);
  const warnings: string[] = [];
  if (triangleCount > warnTriangles) {
    warnings.push(
      `High polygon count (${triangleCount.toLocaleString()} triangles). Performance may suffer on low-end devices.`,
    );
  }

  return { object, triangleCount, warnings };
}

/**
 * Streams a response into a single buffer with progress reporting and an
 * early size-cap abort (DoS guard) — rejects before allocating past maxBytes.
 */
async function readWithProgress(
  response: Response,
  maxBytes: number,
  onProgress: LoadModelOptions["onProgress"],
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const total = Number(response.headers.get("Content-Length") ?? 0);
  if (total > maxBytes) {
    throw new ModelLoadError(
      "oversize",
      `Model file is too large (${(total / 1024 / 1024).toFixed(1)} MB).`,
    );
  }
  if (!response.body) {
    const fallback = await response.arrayBuffer();
    if (fallback.byteLength > maxBytes) {
      throw new ModelLoadError("oversize", "Model file exceeds the size limit.");
    }
    onProgress?.(fallback.byteLength, fallback.byteLength);
    return fallback;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    // Stream chunks must be read sequentially, so awaiting in the loop is intended.
    // eslint-disable-next-line no-await-in-loop
    const { done, value } = await reader.read();
    if (signal?.aborted) {
      void reader.cancel().catch(() => {});
      throw new DOMException("Aborted", "AbortError");
    }
    if (done) break;
    loaded += value.byteLength;
    if (loaded > maxBytes) {
      void reader.cancel().catch(() => {});
      throw new ModelLoadError("oversize", "Model file exceeds the size limit.");
    }
    chunks.push(value);
    onProgress?.(loaded, total);
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress?.(loaded, total || loaded);
  return merged.buffer;
}
