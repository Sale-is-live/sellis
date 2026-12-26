// Reading a person's own 3D file (binary glTF, .glb) in the browser. Nothing is uploaded and nothing outside the file is ever
// fetched. The model is flattened (node transforms applied), measured, and resized to stand on the floor beside him.

const LIMITS = { bytes: 15 * 1024 * 1024, triangles: 300000, size: .2 };
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export class OwnModelError extends Error {
  constructor(code) { super(code); this.code = code; }       // "too-big" | "not-glb" | "compressed" | "outside" | "empty"
}
const fail = (code) => { throw new OwnModelError(code); };

const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[Math.floor(i / 4) * 4 + k], 0));
function local(node) {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation || [0, 0, 0], [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + w * z) * sx, 2 * (x * z - w * y) * sx, 0,
    2 * (x * y - w * z) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + w * x) * sy, 0,
    2 * (x * z + w * y) * sz, 2 * (y * z - w * x) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

export function readOwnModel(buffer) {
  if (buffer.byteLength > LIMITS.bytes) fail("too-big");
  const view = new DataView(buffer);
  if (buffer.byteLength < 28 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) fail("not-glb");
  const jsonLength = view.getUint32(12, true);
  if (20 + jsonLength + 8 > buffer.byteLength) fail("not-glb");
  let json;
  try { json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength))); } catch { fail("not-glb"); }
  const start = 28 + jsonLength;
  if ((json.extensionsRequired || []).some((name) => /draco|meshopt|basisu/i.test(name))) fail("compressed");
  if ((json.buffers || []).some((b) => b.uri) || (json.images || []).some((i) => i.uri)) fail("outside");

  const read = (index) => {                                  // an accessor as plain numbers, honouring stride and normalisation
    const a = json.accessors[index], v = json.bufferViews[a.bufferView];
    if (!v) fail("compressed");
    const Type = TYPES[a.componentType], width = WIDTH[a.type], size = Type.BYTES_PER_ELEMENT;
    if (a.count * width > 3e6) fail("too-big");
    const stride = v.byteStride || width * size, at = start + (v.byteOffset || 0) + (a.byteOffset || 0);
    const out = new (a.componentType === 5126 || a.normalized ? Float32Array : Uint32Array)(a.count * width);
    const top = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] || 1 : 1;
    for (let i = 0; i < a.count; i++) {
      const row = new Type(buffer.slice(at + i * stride, at + i * stride + width * size));
      for (let k = 0; k < width; k++) out[i * width + k] = row[k] / top;
    }
    return out;
  };

  const parts = [];
  let triangles = 0;
  const walk = (index, parent, depth) => {
    const node = json.nodes[index];
    if (!node || depth > 32) return;
    const world = multiply(parent, local(node));
    for (const prim of node.mesh === undefined ? [] : json.meshes[node.mesh].primitives) {
      if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) continue;
      const raw = read(prim.attributes.POSITION), count = raw.length / 3;
      const indices = prim.indices === undefined ? Uint32Array.from({ length: count }, (_, i) => i) : Uint32Array.from(read(prim.indices));
      triangles += indices.length / 3;
      if (triangles > LIMITS.triangles || parts.length > 64) fail("too-big");
      const positions = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i += 3) {
        for (let r = 0; r < 3; r++) positions[i + r] = world[r] * raw[i] + world[4 + r] * raw[i + 1] + world[8 + r] * raw[i + 2] + world[12 + r];
      }
      const normals = new Float32Array(raw.length);
      if (prim.attributes.NORMAL !== undefined) {
        const n = read(prim.attributes.NORMAL);
        for (let i = 0; i < n.length; i += 3) for (let r = 0; r < 3; r++) normals[i + r] = world[r] * n[i] + world[4 + r] * n[i + 1] + world[8 + r] * n[i + 2];
      } else {                                               // no normals in the file: take them from the faces
        for (let t = 0; t < indices.length; t += 3) {
          const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
          const u = [0, 1, 2].map((k) => positions[b + k] - positions[a + k]), v = [0, 1, 2].map((k) => positions[c + k] - positions[a + k]);
          const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          for (const p of [a, b, c]) for (let k = 0; k < 3; k++) normals[p + k] += n[k];
        }
      }
      for (let i = 0; i < normals.length; i += 3) {
        const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
        normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
      }
      const material = json.materials?.[prim.material] || {}, pbr = material.pbrMetallicRoughness || {};
      const color = (pbr.baseColorFactor || [1, 1, 1, 1]).map((v, i) => (i < 3 ? Math.pow(Math.max(0, v), 1 / 2.2) : 1));
      const texture = pbr.baseColorTexture, image = texture && json.images?.[json.textures?.[texture.index]?.source];
      const bytes = image && json.bufferViews[image.bufferView];
      const uv = image && prim.attributes.TEXCOORD_0 !== undefined ? Float32Array.from(read(prim.attributes.TEXCOORD_0)) : null;
      parts.push({ positions, normals, uv, indices, color,
        image: uv && bytes ? new Blob([new Uint8Array(buffer, start + (bytes.byteOffset || 0), bytes.byteLength)], { type: image.mimeType }) : null });
    }
    for (const child of node.children || []) walk(child, world, depth + 1);
  };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const scene = json.scenes?.[json.scene ?? 0];
  for (const root of scene?.nodes || []) walk(root, identity, 0);
  if (!parts.length) fail("empty");

  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const part of parts) part.positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const span = Math.max(...hi.map((v, i) => v - lo[i]));
  if (!(span > 0) || !isFinite(span)) fail("empty");
  const scale = LIMITS.size / span, shift = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (const part of parts) {
    for (let i = 0; i < part.positions.length; i += 3) {     // its front (+z in glTF) turns to face the viewer (-z here)
      const [x, y, z] = [0, 1, 2].map((k) => (part.positions[i + k] - shift[k]) * scale);
      part.positions.set([-x, y, -z], i);
      part.normals.set([-part.normals[i], part.normals[i + 1], -part.normals[i + 2]], i);
    }
  }
  return { parts, size: hi.map((v, i) => (v - lo[i]) * scale) };
}
