import { Id, floors, machines } from './data';
import { Facility } from './facility';
import * as T from 'three';
import { factory, white, steel, dark, orange, yellow, black, blue, glass, concrete } from './model';
import { equipment } from './equipment';

export function plant(scene: T.Scene) {
  const f = factory<Id>();
  const { motion } = f;
  function animate(time: number) {
    for (const o of motion) {
      const { w, offset } = o.userData;
      o.position.x = ((offset + time * 0.00024) % w) - w / 2;
      o.scale.x = Math.max(0.001, Math.min(1, (w / 2 - Math.abs(o.position.x)) / 0.32));
    }
  }
  function floor(upper: boolean) {
    const { group, box: b, tube: t, finish } = f.part(scene, 0, upper ? 4.6 : 0);
    const edge = upper ? 1.55 : 5,
      left = upper ? -6.34 : -8;
    const width = 8 - left,
      cx = 8 - width / 2,
      cz = (edge - 5) / 2;
    b(dark, cx, -0.32, cz, width, 0.24, edge + 5, 0.06);
    b(concrete, cx, -0.12, cz, width, 0.26, edge + 5, 0.04);
    for (let i = -6; i < 8; i += 2) b(0x888d89, i, 0.012, cz, 0.018, 0.005, edge + 5);
    for (let i = -3; i < edge; i += 2) b(0x888d89, cx, 0.012, i, width, 0.005, 0.018);
    b(white, cx, 1.94, -4.95, width, 3.88, 0.18);
    b(blue, cx, 0.46, -4.82, width, 0.9, 0.09);
    for (let i = 0; i < width; i += 0.42) b(steel, left + i, 2.4, -4.85, 0.024, 2.94, 0.04);
    for (let i of [left, -1, 3.5, 7.88]) {
      b(dark, i, 2.04, -4.7, 0.22, 4.12, 0.24);
      b(steel, i, 4, -4.68, 0.37, 0.21, 0.38);
    }
    for (let i = 0; i < 5; i++) {
      b(dark, left + 1.5 + i * 2.85, 2.56, -4.8, 2.57, 1.67, 0.1);
      for (let j = -1; j <= 1; j++)
        b(0x9fcddd, left + 1.5 + i * 2.85 + j * 0.82, 2.56, -4.73, 0.76, 1.52, 0.04);
    }
    for (let i = 0; i < 3; i++)
      t([orange, steel, blue][i], cx, 3.55 + i * 0.19, -4.41, 0.072, width, 0.072, Math.PI / 2);
    t(steel, cx, 3.85, -3.78, 0.27, width, 0.27, Math.PI / 2);
    for (let i = left + 0.45; i < 8; i += 1.3)
      t(dark, i, 3.85, -3.78, 0.28, 0.05, 0.28, Math.PI / 2);
    function rail(a: number, end: number, z: number) {
      for (let i = 0; i <= Math.ceil(end - a); i++)
        b(yellow, a + ((end - a) * i) / Math.ceil(end - a), 0.51, z, 0.057, 1, 0.057);
      for (let y of [0.52, 1]) b(yellow, (a + end) / 2, y, z, end - a, 0.064, 0.07);
    }
    if (upper) {
      rail(left, 7.9, 1.43);
      for (let z = -4.5; z <= 1.5; z++) b(yellow, 7.91, 0.51, z, 0.06, 1, 0.06);
      for (let y of [0.52, 1]) b(yellow, 7.91, y, -1.54, 0.06, 0.06, 6.1);
      equipment(f, group, 'freezer', -4.25, -2.14);
      equipment(f, group, 'storage', -1, -2.14);
      equipment(f, group, 'pack', 2.4, -1.37);
      equipment(f, group, 'racks', 5.97, -2.61);
      equipment(f, group, 'pallet', 6, 0.15);
    } else {
      for (let x of [-6.19, 7.84]) {
        b(dark, x, 2.08, 1.25, 0.25, 4.16, 0.24);
        b(yellow, x, 0.49, 1.25, 0.29, 0.98, 0.28);
        for (let i = 0; i < 3; i++) b(black, x, 0.22 + i * 0.27, 1.25, 0.3, 0.11, 0.29);
      }
      for (let i = 0; i < 18; i++) {
        const y = ((i + 1) * 4.6) / 18,
          z = 3.67 - i * 0.35;
        b(dark, -7.12, y - 0.1, z, 1.49, 0.18, 0.38);
        b(yellow, -7.12, y, z + 0.16, 1.49, 0.035, 0.05);
        if (i % 3 === 0) b(yellow, -7.87, y + 0.49, z, 0.06, 1, 0.06);
      }
      for (let y of [0.5, 1]) {
        const bar = new T.Mesh(
          new T.BoxGeometry(0.07, 0.07, 7.74),
          new T.MeshStandardMaterial({ color: yellow }),
        );
        bar.position.set(-7.87, 2.43 + y, 0.69);
        bar.rotation.x = 0.63;
        group.add(bar);
      }
      b(steel, -7.15, 4.45, -3.58, 1.65, 0.3, 1.85);
      for (let i = 0; i < 4; i++) {
        b(white, -4.94 + i * 1.03, 1.26, -3.45, 1, 2.5, 1);
        b(black, -4.65 + i * 1.03, 1.45, -2.93, 0.06, 0.4, 0.06);
      }
      for (let i = 0; i < 3; i++) {
        t(steel, 4.35 + i * 1.24, 1.61, -2.75, 0.57, 2.97);
        t(orange, 4.35 + i * 1.24, 2.46, -2.75, 0.58, 0.21);
        t(dark, 4.35 + i * 1.24, 3.24, -2.75, 0.14, 0.34);
      }
      for (let z of [3.96, 4.72]) b(yellow, 0.76, 0.024, z, 13.55, 0.012, 0.08);
      for (let x = -5.85; x < 7.6; x += 0.6) b(white, x, 0.023, 4.34, 0.32, 0.01, 0.055);
      equipment(f, group, 'mixer', -5, 2.35);
      equipment(f, group, 'divider', -3.03, 2.46);
      equipment(f, group, 'belt', -0.7, 2.49);
      equipment(f, group, 'oven', 1.64, 0.53);
      equipment(f, group, 'cooling', 4.93, 2.53);
    }
    return finish();
  }
  return { ...f, animate, levels: [floor(false), floor(true)] };
}

export const bakery: Facility = {
  title: 'Bakery Digital Twin',
  machines,
  floors,
  build: plant,
  camera(view) {
    const all = view === 'All floors';
    return {
      target: [
        0,
        all ? 3.18 : view === 'Ground floor' ? 1.5 : 6.1,
        view === 'First floor' ? -1.65 : 0,
      ],
      direction: [0.49, all ? 0.49 : 0.81, 1],
      distance: all ? 35 : 30,
      width: 37,
    };
  },
};
