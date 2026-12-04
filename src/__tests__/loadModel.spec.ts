import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  ModelLoadError,
  countTriangles,
  disposeLoadedModel,
  loadModel,
  normalizeModel,
} from "@/world/loadModel";

function boxAt(x: number, y: number, z: number, size = 2): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    new THREE.MeshStandardMaterial({ color: 0xff0000 }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

describe("normalizeModel", () => {
  it("centers horizontally, grounds the base and scales to target height", () => {
    const group = new THREE.Group();
    group.add(boxAt(10, 5, -6, 4)); // spans y 3..7, height 4
    normalizeModel(group, 2);

    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    expect(size.y).toBeCloseTo(2, 5);
    expect(center.x).toBeCloseTo(0, 5);
    expect(center.z).toBeCloseTo(0, 5);
    expect(box.min.y).toBeCloseTo(0, 5);
  });

  it("leaves degenerate (zero-size) geometry alone", () => {
    const group = new THREE.Group();
    expect(() => normalizeModel(group)).not.toThrow();
  });
});

describe("countTriangles", () => {
  it("counts indexed geometry", () => {
    const group = new THREE.Group();
    group.add(boxAt(0, 1, 0)); // BoxGeometry: 12 triangles
    expect(countTriangles(group)).toBe(12);
  });

  it("counts non-indexed geometry", () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
    );
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geometry));
    expect(countTriangles(group)).toBe(1);
  });

  it("ignores meshes without position data", () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BufferGeometry()));
    expect(countTriangles(group)).toBe(0);
  });
});

describe("disposeLoadedModel", () => {
  it("disposes geometries, materials and textures without throwing", () => {
    const group = new THREE.Group();
    const mesh = boxAt(0, 1, 0);
    (mesh.material as THREE.MeshStandardMaterial).map = new THREE.DataTexture(
      new Uint8Array([255, 0, 0, 255]),
      1,
      1,
    );
    group.add(mesh);
    expect(() => disposeLoadedModel(group)).not.toThrow();
  });
});

describe("loadModel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects immediately on an aborted signal", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(loadModel("/models/Duck.glb", { signal: controller.signal })).rejects.toBeInstanceOf(
      ModelLoadError,
    );
  });

  it("maps connection failures to network errors", async () => {
    // Unroutable address: fetch rejects without any HTTP exchange.
    await expect(loadModel("http://127.0.0.1:1/models/x.glb")).rejects.toMatchObject({
      name: "ModelLoadError",
      kind: "network",
    });
  });

  it("rejects oversized downloads before parsing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Promise.resolve(
          new Response("x", { headers: { "Content-Length": "999999999" } }),
        ),
      ),
    );
    await expect(loadModel("/models/Duck.glb")).rejects.toMatchObject({
      name: "ModelLoadError",
      kind: "oversize",
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rejects garbage bytes as parse errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Promise.resolve(
          new Response("not a glb file", {
            headers: { "Content-Type": "model/gltf-binary" },
          }),
        ),
      ),
    );
    await expect(loadModel("/models/broken.glb")).rejects.toMatchObject({
      name: "ModelLoadError",
      kind: "parse",
    });
  });
});
