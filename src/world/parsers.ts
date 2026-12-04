import * as THREE from "three";

/**
 * Parses a downloaded model file into a three.js object. Each loader is imported on demand
 * so a visitor only downloads the code for the format they actually open.
 */
export async function parseModel(
  format: string,
  buffer: ArrayBuffer,
  basePath: string,
): Promise<THREE.Object3D> {
  switch (format) {
    case "glb":
    case "gltf": {
      const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
      const gltf = await new GLTFLoader().parseAsync(buffer, basePath);
      return gltf.scene;
    }
    case "obj": {
      const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
      return new OBJLoader().parse(new TextDecoder().decode(buffer));
    }
    case "fbx": {
      const { FBXLoader } = await import("three/addons/loaders/FBXLoader.js");
      return new FBXLoader().parse(buffer, basePath);
    }
    case "stl": {
      const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
      return meshFromGeometry(new STLLoader().parse(buffer));
    }
    case "ply": {
      const { PLYLoader } = await import("three/addons/loaders/PLYLoader.js");
      return meshFromGeometry(new PLYLoader().parse(buffer));
    }
    case "dae": {
      const { ColladaLoader } = await import("three/addons/loaders/ColladaLoader.js");
      const collada = new ColladaLoader().parse(new TextDecoder().decode(buffer), basePath);
      if (!collada) throw new Error("Empty Collada file");
      return collada.scene;
    }
    case "3mf": {
      const { ThreeMFLoader } = await import("three/addons/loaders/3MFLoader.js");
      return new ThreeMFLoader().parse(buffer);
    }
    default:
      throw new Error(`Cannot preview .${format} files in 3D`);
  }
}

/** STL/PLY carry bare geometry: give it a neutral material (or vertex colors when present). */
function meshFromGeometry(geometry: THREE.BufferGeometry): THREE.Mesh {
  geometry.computeVertexNormals();
  const hasColors = geometry.hasAttribute("color");
  const material = new THREE.MeshStandardMaterial({
    color: hasColors ? 0xffffff : 0xb8c0cc,
    vertexColors: hasColors,
    roughness: 0.6,
    metalness: 0.1,
  });
  return new THREE.Mesh(geometry, material);
}
