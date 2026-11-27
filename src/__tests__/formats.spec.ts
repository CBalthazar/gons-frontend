import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FORMATS, formatOf } from "@/world/formats";
import { parseModel } from "@/world/parsers";
import { countTriangles } from "@/world/loadModel";

// Node's Buffer, not jsdom's TextEncoder: three's loaders check `instanceof ArrayBuffer`,
// which fails for buffers created in jsdom's realm (real browsers are unaffected).
const bytes = (s: string): ArrayBuffer => Uint8Array.from(Buffer.from(s)).buffer as ArrayBuffer;

describe("format registry", () => {
  it("recognizes accepted extensions and rejects the rest", () => {
    expect(formatOf("Fox.GLB")).toBe("glb");
    expect(formatOf("scan.jpeg")).toBe("jpg");
    expect(formatOf("part.3mf")).toBe("3mf");
    expect(formatOf("setup.exe")).toBeUndefined();
    expect(formatOf("noextension")).toBeUndefined();
  });

  it("knows which formats open in 3D", () => {
    expect(FORMATS.fbx!.viewer).toBe("three");
    expect(FORMATS.blend!.viewer).toBe("none");
    expect(FORMATS.png!.viewer).toBe("image");
  });
});

describe("parseModel", () => {
  it("parses OBJ", async () => {
    const obj = await parseModel("obj", bytes("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n"), "");
    expect(countTriangles(obj)).toBe(1);
  });

  it("parses ASCII STL into a lit mesh", async () => {
    const stl = `solid t
facet normal 0 0 1
 outer loop
  vertex 0 0 0
  vertex 1 0 0
  vertex 0 1 0
 endloop
endfacet
endsolid t
`;
    const obj = await parseModel("stl", bytes(stl), "");
    expect(countTriangles(obj)).toBe(1);
    expect(((obj as THREE.Mesh).material as THREE.Material).type).toBe("MeshStandardMaterial");
  });

  it("parses ASCII PLY", async () => {
    const ply = `ply
format ascii 1.0
element vertex 3
property float x
property float y
property float z
element face 1
property list uchar int vertex_indices
end_header
0 0 0
1 0 0
0 1 0
3 0 1 2
`;
    expect(countTriangles(await parseModel("ply", bytes(ply), ""))).toBe(1);
  });

  it("parses Collada", async () => {
    const dae = `<?xml version="1.0"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
 <asset><unit meter="1"/><up_axis>Y_UP</up_axis></asset>
 <library_geometries><geometry id="g"><mesh>
  <source id="p"><float_array id="pa" count="9">0 0 0 1 0 0 0 1 0</float_array>
   <technique_common><accessor source="#pa" count="3" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
  <vertices id="v"><input semantic="POSITION" source="#p"/></vertices>
  <triangles count="1"><input semantic="VERTEX" source="#v" offset="0"/><p>0 1 2</p></triangles>
 </mesh></geometry></library_geometries>
 <library_visual_scenes><visual_scene id="s"><node id="n"><instance_geometry url="#g"/></node></visual_scene></library_visual_scenes>
 <scene><instance_visual_scene url="#s"/></scene>
</COLLADA>`;
    expect(countTriangles(await parseModel("dae", bytes(dae), ""))).toBe(1);
  });

  it("refuses formats that cannot be shown in 3D", async () => {
    await expect(parseModel("blend", bytes("BLENDER"), "")).rejects.toThrow(/Cannot preview/);
  });
});
