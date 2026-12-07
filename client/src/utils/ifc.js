import * as THREE from 'three';
import * as WebIFC from 'web-ifc';

// Parses an IFC file in the browser (web-ifc, WebAssembly) and returns a THREE.Group.
export async function loadIfc(buffer) {
  const api = new WebIFC.IfcAPI();
  api.SetWasmPath('/');
  await api.Init();
  const modelId = api.OpenModel(new Uint8Array(buffer));
  const group = new THREE.Group();

  api.StreamAllMeshes(modelId, (mesh) => {
    const placed = mesh.geometries;
    for (let i = 0; i < placed.size(); i++) {
      const pg = placed.get(i);
      const geom = api.GetGeometry(modelId, pg.geometryExpressID);
      const verts = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());
      const index = api.GetIndexArray(geom.GetIndexData(), geom.GetIndexDataSize());
      const count = verts.length / 6; // x y z nx ny nz
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      for (let v = 0; v < count; v++) {
        pos[v * 3] = verts[v * 6]; pos[v * 3 + 1] = verts[v * 6 + 1]; pos[v * 3 + 2] = verts[v * 6 + 2];
        nor[v * 3] = verts[v * 6 + 3]; nor[v * 3 + 1] = verts[v * 6 + 4]; nor[v * 3 + 2] = verts[v * 6 + 5];
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      bg.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      const c = pg.color;
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(c.x, c.y, c.z), opacity: c.w, transparent: c.w < 1, side: THREE.DoubleSide, roughness: 0.85,
      });
      const m = new THREE.Mesh(bg, mat);
      m.applyMatrix4(new THREE.Matrix4().fromArray(pg.flatTransformation));
      group.add(m);
      geom.delete();
    }
  });
  api.CloseModel(modelId);
  group.rotation.x = -Math.PI / 2; // IFC is Z-up, three.js is Y-up
  return group;
}
