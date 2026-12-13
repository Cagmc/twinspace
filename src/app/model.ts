import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const steel = 0xa9bbc3,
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
export function factory<Id extends string>() {
  const materials = new Map<number, T.MeshStandardMaterial>();
  function material(c: number) {
    let m = materials.get(c);
    if (!m) {
      m = new T.MeshStandardMaterial({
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
      materials.set(c, m);
    }
    return m;
  }
  const targets = new Map<Id, T.Group>();
  const motion: T.Object3D[] = [];
  function part(parent: T.Object3D, x = 0, y = 0, z = 0, id?: Id) {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    if (id) {
      group.userData['id'] = id;
      targets.set(id, group);
    }
    const batches = new Map<number, T.BufferGeometry[]>();
    function add(g: T.BufferGeometry, c: number, a: number, b: number, d: number, angle = 0) {
      if (g.index) {
        const old = g;
        g = g.toNonIndexed();
        old.dispose();
      }
      g.rotateZ(angle);
      g.translate(a, b, d);
      if (!batches.has(c)) batches.set(c, []);
      batches.get(c)!.push(g);
    }
    function box(
      c: number,
      a: number,
      b: number,
      d: number,
      w: number,
      h: number,
      l: number,
      r = 0,
      angle = 0,
    ) {
      add(
        r ? new RoundedBoxGeometry(w, h, l, 1, r) : new T.BoxGeometry(w, h, l),
        c,
        a,
        b,
        d,
        angle,
      );
    }
    function tube(
      c: number,
      a: number,
      b: number,
      d: number,
      r: number,
      h: number,
      top = r,
      angle = 0,
    ) {
      add(new T.CylinderGeometry(top, r, h, 24), c, a, b, d, angle);
    }
    function finish() {
      for (const [color, geos] of batches) {
        const mesh = new T.Mesh(mergeGeometries(geos), material(color));
        mesh.castShadow = color !== glass;
        mesh.receiveShadow = true;
        group.add(mesh);
        geos.forEach((g) => g.dispose());
      }
      batches.clear();
      return group;
    }
    return { group, box, tube, add, finish };
  }
  return { part, targets, motion, materials };
}
export type Factory<Id extends string> = ReturnType<typeof factory<Id>>;
