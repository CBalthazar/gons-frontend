/** Formats the platform accepts, mirroring backend/src/modules/storage/formats.ts. */
export type ViewerKind = "three" | "image" | "none";

export const FORMATS: Record<string, { label: string; viewer: ViewerKind }> = {
  glb: { label: "GLB", viewer: "three" },
  gltf: { label: "glTF", viewer: "three" },
  obj: { label: "OBJ", viewer: "three" },
  fbx: { label: "FBX", viewer: "three" },
  stl: { label: "STL", viewer: "three" },
  ply: { label: "PLY", viewer: "three" },
  dae: { label: "Collada (DAE)", viewer: "three" },
  "3mf": { label: "3MF", viewer: "three" },
  blend: { label: "Blender", viewer: "none" },
  zip: { label: "ZIP archive", viewer: "none" },
  png: { label: "PNG", viewer: "image" },
  jpg: { label: "JPG", viewer: "image" },
  webp: { label: "WebP", viewer: "image" },
};

export const ACCEPT_ATTRIBUTE = Object.keys(FORMATS)
  .map((ext) => `.${ext}`)
  .concat(".jpeg")
  .join(",");

export const PREVIEW_ACCEPT = ".png,.jpg,.jpeg,.webp";

export function formatOf(filename: string): string | undefined {
  const m = /\.([A-Za-z0-9]+)$/.exec(filename);
  if (!m) return undefined;
  const raw = m[1]!.toLowerCase();
  const ext = raw === "jpeg" ? "jpg" : raw;
  return ext in FORMATS ? ext : undefined;
}

export const formatLabel = (ext: string): string => FORMATS[ext]?.label ?? ext.toUpperCase();
