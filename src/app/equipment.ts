import * as T from 'three';
import {
  Factory,
  steel,
  white,
  dark,
  orange,
  yellow,
  blue,
  black,
  glass,
  green,
  heat,
} from './model';
import { Id } from './data';
export function equipment(f: Factory<Id>, parent: T.Group, id: Id, x: number, z: number) {
  const { group, box: b, tube: t, finish } = f.part(parent, x, 0, z, id);
  function controls(x: number, y: number, z: number) {
    b(dark, x, y, z, 0.5, 0.68, 0.12, 0.04);
    b(0x43bad5, x, y + 0.09, z + 0.07, 0.38, 0.26, 0.02);
    for (let i = -1; i <= 1; i++)
      b([green, yellow, 0xc22316][i + 1], x + i * 0.14, y - 0.16, z + 0.08, 0.08, 0.08, 0.05, 0.03);
  }
  function feet(w: number, d: number) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        b(steel, i * w, 0.5, j * d, 0.12, 1, 0.12);
        b(black, i * w, 0.07, j * d, 0.23, 0.14, 0.23);
      }
  }
  function stack(x: number, y: number, z: number) {
    t(black, x, y + 0.18, z, 0.045, 0.36);
    [orange, yellow, green].forEach((c, i) => t(c, x, y + 0.42 + i * 0.14, z, 0.09, 0.13));
  }
  function carton(x: number, y: number, z: number, w: number, h: number, d: number) {
    b(0xce8c4a, x, y, z, w, h, d, 0.025);
    b(0xf1ba75, x, y, z, 0.14, h + 0.01, d + 0.01);
    b(white, x + w * 0.24, y, z + d / 2, 0.22, 0.14, 0.02);
  }
  function conveyor(w: number, d: number, loaves: boolean) {
    feet(w / 2 - 0.19, d / 2 - 0.1);
    b(dark, 0, 0.94, 0, w, 0.28, d, 0.09);
    b(blue, 0, 1.08, 0, w - 0.1, 0.05, d - 0.1);
    for (const side of [-1, 1]) {
      b(steel, 0, 1, (side * d) / 2, w, 0.21, 0.08);
      for (let i = -w / 2 + 0.18; i < w / 2; i += 0.36)
        b(dark, i, 1, side * (d / 2 + 0.05), 0.06, 0.06, 0.025);
    }
    b(orange, -w / 2 + 0.25, 0.79, d / 2, 0.45, 0.36, 0.38, 0.06);
    const pitch = w / Math.round(w / 0.74);
    for (let i = 0; i < Math.round(w / 0.74); i++) {
      const item = f.part(group);
      item.box(0x6399a3, 0, 1.11, 0, 0.024, 0.01, d - 0.1);
      if (loaves) {
        item.box(black, 0, 1.14, 0, 0.63, 0.055, d - 0.18, 0.02);
        for (const j of [-1, 1]) {
          item.box(id === 'belt' ? 0xf6d594 : 0xbd5719, 0, 1.28, j * 0.29, 0.49, 0.28, 0.45, 0.13);
          for (let k = -1; k <= 1; k++)
            item.box(0xffcb71, k * 0.11, 1.415, j * 0.29, 0.036, 0.016, 0.27, 0.008);
        }
      }
      const obj = item.finish();
      obj.traverse((child) => (child.castShadow = false));
      obj.userData = { w, offset: i * pitch };
      f.motion.push(obj);
    }
  }
  switch (id) {
    case 'mixer':
      b(dark, 0, 0.18, 0, 2, 0.28, 2, 0.1);
      b(white, 0, 1.45, -0.58, 1.52, 2.6, 0.8, 0.14);
      t(steel, 0, 0.91, 0.29, 0.69, 1.26, 0.98);
      t(white, 0, 1.55, 0.29, 1, 0.08);
      t(black, 0, 1.6, 0.29, 0.93, 0.025);
      t(steel, 0, 2, 0.25, 0.13, 0.94);
      b(orange, 0, 2.66, 0, 1.58, 0.65, 2, 0.19);
      controls(0.36, 2.66, 1);
      for (let i = 0; i < 24; i++)
        t(
          steel,
          0.94 * Math.sin((i * Math.PI) / 12),
          1.83,
          0.29 + 0.94 * Math.cos((i * Math.PI) / 12),
          0.022,
          0.5,
        );
      t(steel, 0, 2.09, 0.29, 0.97, 0.05);
      stack(-0.52, 2.97, -0.45);
      break;
    case 'divider':
      feet(0.62, 0.54);
      b(white, 0, 1.08, 0, 1.54, 1.65, 1.42, 0.09);
      b(orange, 0, 1.87, 0, 1.58, 0.23, 1.45);
      t(steel, 0, 2.39, 0, 0.35, 0.92, 0.95);
      t(black, 0, 2.86, 0, 0.9, 0.02);
      controls(0.33, 1.36, 0.71);
      for (let i = 0; i < 5; i++) b(dark, -0.37, 0.64 + i * 0.1, 0.72, 0.48, 0.04, 0.04);
      break;
    case 'belt':
      conveyor(3, 1.37, true);
      break;
    case 'cooling':
      conveyor(4.5, 1.45, true);
      break;
    case 'oven':
      b(dark, 0, 0.26, 0, 3.55, 0.5, 2.55, 0.1);
      b(steel, 0, 1.74, 0, 3.68, 2.65, 2.62, 0.12);
      b(orange, 1.36, 1.72, 1.32, 0.82, 2.57, 0.14, 0.05);
      controls(1.36, 2.34, 1.42);
      for (let i = 0; i < 3; i++) {
        const y = 0.94 + i * 0.8;
        b(black, -0.42, y, 1.32, 2.53, 0.73, 0.11, 0.05);
        b(heat, -0.42, y, 1.38, 2.29, 0.43, 0.04, 0.04);
        b(0x8c320b, -0.42, y, 1.41, 2.24, 0.31, 0.02);
        for (let j = 0; j < 5; j++)
          b(0xffb035, -1.27 + j * 0.42, y - 0.05, 1.45, 0.36, 0.17, 0.1, 0.07);
        b(steel, -0.42, y + 0.28, 1.5, 2, 0.07, 0.1, 0.03);
      }
      for (let i = 0; i < 8; i++) b(black, 1.36, 0.73 + i * 0.1, 1.42, 0.54, 0.04, 0.03);
      b(dark, 0, 3.08, 0, 3.7, 0.16, 2.7);
      t(steel, -0.8, 3.65, 0, 0.34, 1.08);
      stack(1.58, 3.15, 0.88);
      const glow = new T.PointLight(0xff7926, 4, 3);
      glow.position.set(-0.4, 1.3, 1.85);
      group.add(glow);
      break;
    case 'freezer':
    case 'storage': {
      const freeze = id === 'freezer',
        w = freeze ? 3.5 : 2.55;
      b(freeze ? blue : steel, 0, 1.61, 0, w, 3.22, 2.35, 0.1);
      for (const side of [-1, 1]) {
        const x = side * w * 0.238;
        b(white, x, 1.46, 1.18, w * 0.46, 2.74, 0.12, 0.055);
        b(dark, x, 1.87, 1.25, w * 0.29, 0.81, 0.045, 0.02);
        b(glass, x, 1.87, 1.28, w * 0.26, 0.72, 0.04);
        b(steel, side * 0.14, 1.26, 1.33, 0.07, 0.62, 0.1, 0.03);
      }
      for (let i = 0; i < 12; i++) b(black, -w * 0.44 + i * 0.1, 3, 1.19, 0.047, 0.21, 0.05);
      b(green, w * 0.38, 3, 1.2, 0.27, 0.08, 0.04);
      break;
    }
    case 'pack':
      conveyor(3.55, 1.36, false);
      b(white, 0, 0.55, 0, 1.86, 0.94, 1.52, 0.07);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) b(dark, i * 0.91, 1.85, j * 0.71, 0.1, 1.52, 0.1);
      b(glass, 0, 1.87, 0.71, 1.79, 1.47, 0.05);
      b(orange, 0, 2.58, 0, 2.04, 0.43, 1.64, 0.07);
      controls(0.68, 2.35, 0.87);
      b(steel, 0, 2, 0, 0.52, 1, 1);
      carton(-1.32, 1.35, 0, 0.73, 0.47, 0.86);
      stack(-0.75, 2.78, 0);
      break;
    case 'racks':
      for (const x of [-1.6, 1.6])
        for (const z of [-0.68, 0.68]) b(blue, x, 1.61, z, 0.12, 3.22, 0.13);
      for (let i = 0; i < 3; i++) {
        b(orange, 0, 0.19 + i, 0, 3.35, 0.16, 1.46);
        for (let j = -1; j <= 1; j++)
          if (i < 2 || j !== 1) carton(j, 0.64 + i, 0, 0.94, 0.73, 1.27);
      }
      break;
    case 'pallet':
      for (let i = -3; i <= 3; i++) b(0xb67840, i * 0.29, 0.21, 0, 0.25, 0.14, 1.56);
      for (let j = -1; j <= 1; j++) b(0x885631, 0, 0.08, j * 0.65, 2, 0.16, 0.2);
      for (let i = 0; i < 2; i++)
        for (let j of [-1, 1]) carton(j * 0.48, 0.6 + i * 0.64, 0, 0.92, 0.63, 1.38);
      break;
  }
  return finish();
}
