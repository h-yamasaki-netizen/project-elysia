import fs from "node:fs";
import assert from "node:assert/strict";
import { BufferGeometry, BufferAttribute } from "three";

const types = {
  5126: Float32Array,
  5125: Uint32Array,
  5123: Uint16Array,
  5121: Uint8Array,
  5120: Int8Array,
  5122: Int16Array,
};
const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const word = (x) => {
  let b = Buffer.alloc(4);
  b.writeUInt32LE(x);
  return b;
};
const raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
export class GLB {
  constructor(file) {
    const b = fs.readFileSync(file);
    assert.equal(b.toString("ascii", 0, 4), "glTF");
    const end = 20 + b.readUInt32LE(12);
    this.json = JSON.parse(b.toString("utf8", 20, end));
    this.views = this.json.bufferViews.map((v) => {
      assert(!v.byteStride);
      const start = end + 8 + (v.byteOffset || 0);
      return b.subarray(start, start + v.byteLength);
    });
    this.cache = new Map();
  }
  png(i) {
    return this.views[this.json.images[i].bufferView];
  }
  setPng(i, b) {
    this.views[this.json.images[i].bufferView] = Buffer.from(b);
  }
  data(i) {
    if (this.cache.has(i)) return this.cache.get(i);
    const a = this.json.accessors[i],
      type = types[a.componentType],
      n = sizes[a.type];
    const read = (v, t, len) => {
      const b = this.views[v.bufferView];
      return new t(b.buffer, b.byteOffset + (v.byteOffset || 0), len);
    };
    let out =
      a.bufferView == null ? new type(a.count * n) : read(a, type, a.count * n);
    if (a.sparse) {
      out = out.slice();
      const { indices, values, count } = a.sparse;
      const keys = read(indices, types[indices.componentType], count),
        valuesArray = read(values, type, count * n);
      for (let j = 0; j < count; j++)
        out.set(valuesArray.subarray(j * n, j * n + n), keys[j] * n);
    }
    this.cache.set(i, out);
    return out;
  }
  add(array, type = "VEC3", normalized = false) {
    const componentType = Number(
        Object.keys(types).find((k) => types[k] === array.constructor),
      ),
      count = array.length / sizes[type];
    assert(componentType && Number.isInteger(count) && count > 0);
    const i =
      this.json.accessors.push({
        componentType,
        type,
        count,
        ...(normalized ? { normalized: true } : {}),
      }) - 1;
    this.cache.set(i, array);
    return i;
  }
  normals(p) {
    const geom = new BufferGeometry();
    geom.setAttribute(
      "position",
      new BufferAttribute(this.data(p.attributes.POSITION), 3),
    );
    geom.setIndex(new BufferAttribute(this.data(p.indices), 1));
    geom.computeVertexNormals();
    p.attributes.NORMAL = this.add(geom.attributes.normal.array);
  }
  save(file) {
    const obj = structuredClone(this.json),
      chunks = [],
      uses = new Map(),
      positions = new Set(),
      targets = new Map();
    const take = (i) => {
      if (!uses.has(i)) uses.set(i, uses.size);
      return uses.get(i);
    };
    for (const m of obj.meshes)
      for (const p of m.primitives) {
        if (p.indices != null) {
          targets.set(p.indices, 34963);
          p.indices = take(p.indices);
        }
        // A weightless slot is padding in glTF, not another joint.
        if (p.attributes.JOINTS_0 != null) {
          const w = this.data(p.attributes.WEIGHTS_0),
            j = this.data(p.attributes.JOINTS_0);
          for (let k = 0; k < w.length; k++) if (w[k] === 0) j[k] = 0;
        }
        for (const q of [p.attributes, ...(p.targets || [])]) {
          if (q.POSITION != null) positions.add(q.POSITION);
          for (const key of Object.keys(q)) {
            targets.set(q[key], 34962);
            q[key] = take(q[key]);
          }
        }
      }
    for (const s of obj.skins)
      s.inverseBindMatrices = take(s.inverseBindMatrices);
    for (const a of obj.animations)
      for (const s of a.samplers) {
        s.input = take(s.input);
        s.output = take(s.output);
      }
    let len = 0;
    obj.bufferViews = [];
    function view(b) {
      const v = { buffer: 0, byteOffset: len, byteLength: b.byteLength };
      const pad = (4 - (b.byteLength % 4)) % 4;
      chunks.push(b, Buffer.alloc(pad));
      len += b.byteLength + pad;
      return obj.bufferViews.push(v) - 1;
    }
    obj.accessors = Array.from(uses.keys(), (i) => {
      const a = obj.accessors[i],
        buf = this.data(i),
        n = sizes[a.type];
      assert.equal(buf.length, a.count * n);
      delete a.byteOffset;
      if (positions.has(i)) {
        a.min = [Infinity, Infinity, Infinity];
        a.max = [-Infinity, -Infinity, -Infinity];
        for (let j = 0; j < buf.length; j++) {
          const x = buf[j],
            k = j % 3;
          assert(Number.isFinite(x));
          a.min[k] = Math.min(a.min[k], x);
          a.max[k] = Math.max(a.max[k], x);
        }
      }
      if (a.sparse) {
        const ids = [],
          values = [];
        for (let j = 0; j < a.count; j++) {
          let nz = false;
          for (let k = 0; k < n; k++) nz ||= buf[j * n + k] !== 0;
          if (nz) {
            ids.push(j);
            for (let k = 0; k < n; k++) values.push(buf[j * n + k]);
          }
        }
        if (ids.length && ids.length < a.count * 0.72 && a.count < 65536) {
          delete a.bufferView;
          a.sparse = {
            count: ids.length,
            indices: {
              bufferView: view(raw(new Uint16Array(ids))),
              componentType: 5123,
            },
            values: { bufferView: view(raw(new buf.constructor(values))) },
          };
          return a;
        }
        delete a.sparse;
      }
      a.bufferView = view(raw(buf));
      if (targets.has(i)) obj.bufferViews[a.bufferView].target = targets.get(i);
      return a;
    });
    obj.images.forEach((im, i) => (im.bufferView = view(this.png(i))));
    obj.buffers = [{ byteLength: len }];
    const json = Buffer.from(JSON.stringify(obj));
    const meta = Buffer.concat([
      json,
      Buffer.alloc((4 - (json.length % 4)) % 4, 32),
    ]);
    fs.writeFileSync(
      file,
      Buffer.concat([
        Buffer.from("glTF"),
        word(2),
        word(28 + len + meta.length),
        word(meta.length),
        Buffer.from("JSON"),
        meta,
        word(len),
        word(0x004e4942),
        ...chunks,
      ]),
    );
  }
}
export default GLB;
