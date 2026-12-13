import type { Material, Shape } from './descriptor';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const steel = 0xa9bbc3,
  white = 0xf1f2ed,
  dark = 0x30414d,
  orange = 0xf5621d,
  yellow = 0xffb400,
  blue = 0x277090,
  black = 0x14202b,
  glass = 0x75b9cc,
  concrete = 0xc6c7bf,
  green = 0x23ff83,
  heat = 0xff7020;

const palette = { steel, white, dark, orange, yellow, blue, black, glass, concrete, green, heat };
export function createMaterial(spec: Material) {
  if (typeof spec === 'object')
    return new T.MeshStandardMaterial({ ...spec, transparent: (spec.opacity ?? 1) < 1 });
  const c = Object.hasOwn(palette, spec)
    ? palette[spec as keyof typeof palette]
    : new T.Color(spec).getHex();
  const m = new T.MeshStandardMaterial({
    color: c,
    roughness: c === steel ? 0.33 : 0.63,
    metalness: c === steel ? 0.68 : 0.09,
  });
  if (c === glass) {
    m.transparent = true;
    m.opacity = 0.55;
    m.roughness = 0.08;
  }
  if (c === green || c === heat) {
    m.emissive.setHex(c);
    m.emissiveIntensity = 1.3;
  }
  if (c === steel || c === concrete) {
    const pixels = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < pixels.length; i += 4) {
      const v = 255 - Math.random() * (c === steel ? 48 : 32);
      pixels.set([v, v, v, 255], i);
    }
    const tex = new T.DataTexture(pixels, 256, 256);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(c === steel ? 0.035 : 6, 6);
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    m.map = tex;
  }
  return m;
}
export function geometry(n: Shape): T.BufferGeometry {
  switch (n.type) {
    case 'box':
      return n.radius
        ? new RoundedBoxGeometry(...n.size, 1, n.radius)
        : new T.BoxGeometry(...n.size);
    case 'cone':
      return new T.ConeGeometry(n.radius, n.height, 24);
    case 'cylinder':
      return new T.CylinderGeometry(n.top ?? n.radius, n.radius, n.height, 24);
    case 'icosahedron':
      return new T.IcosahedronGeometry(n.radius);
    case 'sphere':
      return new T.SphereGeometry(n.radius);
    case 'plane':
      return new T.PlaneGeometry(...n.size);
    case 'torus':
      return new T.TorusGeometry(n.radius, n.tube);
    case 'extrude':
      return new T.ExtrudeGeometry(new T.Shape(n.profile.map((p) => new T.Vector2(...p))), {
        depth: n.depth,
        bevelEnabled: false,
      });
    case 'mesh': {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(n.vertices.flat(), 3));
      g.setAttribute(
        'uv',
        new T.Float32BufferAttribute(new Float32Array(n.vertices.length * 2), 2),
      );
      g.setIndex(n.indices);
      g.computeVertexNormals();
      return g;
    }
  }
}

// Merge only within a single selectable or independently animated group.
export function batch(parent: T.Group) {
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function collect(group: T.Group, transform: T.Matrix4) {
    for (const o of [...group.children]) {
      if (o.userData['animated']) continue;
      o.updateMatrix();
      const matrix = transform.clone().multiply(o.matrix);
      if (o instanceof T.Group) {
        collect(o, matrix);
        if (!o.children.length) group.remove(o);
        continue;
      }
      if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh) continue;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      g.applyMatrix4(matrix);
      if (g !== o.geometry) o.geometry.dispose();
      if (!batches.has(o.material)) batches.set(o.material, []);
      batches.get(o.material)!.push(g);
      group.remove(o);
    }
  }
  collect(parent, new T.Matrix4());
  for (const [material, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = material.userData['castShadow'];
    mesh.receiveShadow = true;
    parent.add(mesh);
    parts.forEach((p) => p.dispose());
  }
}
