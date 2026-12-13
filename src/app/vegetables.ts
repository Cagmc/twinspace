import * as T from 'three';
import { Facility } from './facility';
import { stations, Station } from './vegetable-data';
import {
  factory,
  steel,
  white,
  dark,
  orange,
  yellow,
  black,
  blue,
  glass,
  concrete,
  green,
} from './model';

const belt = 0x218257,
  mint = 0x61b63b,
  water = 0x30b8de,
  ice = 0x4ea2c8;
export function vegetablePlant(scene: T.Scene) {
  const f = factory<Station>();
  const updates: Array<(seconds: number) => void> = [];
  const floor = f.part(scene);
  const { box: b, tube: t, group: hall } = floor;
  b(dark, 0, -0.32, 0, 17, 0.24, 11, 0.08);
  b(concrete, 0, -0.12, 0, 17, 0.26, 11, 0.04);
  for (let x = -8; x <= 8; x += 2) b(steel, x, 0.014, 0, 0.022, 0.005, 11);
  for (let z = -5; z <= 5; z += 2) b(steel, 0, 0.014, z, 17, 0.005, 0.022);
  b(white, 0, 1.93, -5.43, 17, 3.86, 0.18);
  b(belt, 0, 0.52, -5.3, 17, 1, 0.12);
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.4;
    b(dark, x, 2.44, -5.32, 2.17, 1.75, 0.09);
    for (let j = -1; j < 2; j++) b(0x9ecbd9, x + j * 0.69, 2.44, -5.25, 0.63, 1.59, 0.07);
    b(dark, x - 1.17, 2, -5.15, 0.12, 4, 0.27);
  }
  for (let i = 0; i < 3; i++)
    t(
      [steel, blue, belt][i],
      0,
      3.53 + i * 0.24,
      -4.87,
      i === 0 ? 0.14 : 0.08,
      16.75,
      undefined,
      Math.PI / 2,
    );
  for (let x of [-0.4, 3.2, 6.6]) {
    t(steel, x, 2, -4.87, 0.11, 3.1);
    b(blue, x, 1.09, -4.05, 0.19, 0.19, 1.65, 0.08);
  }
  for (let x of [-6.6, -5.7, -4.8]) {
    b(white, x, 1.04, -4.62, 0.88, 2.05, 0.72, 0.035);
    b(dark, x + 0.26, 1, -4.24, 0.055, 0.32, 0.035);
  }
  for (let z of [-0.83, 0.8]) {
    b(dark, -1, 0.026, z, 12.5, 0.04, 0.28);
    for (let i = 0; i < 105; i++) b(steel, i * 0.12 - 7.22, 0.05, z, 0.063, 0.02, 0.275);
  }
  for (let x of [-5, 0, 5]) {
    for (let i = 0; i < 5; i++) b(yellow, x + i * 0.46, 0.033, 4.92, 0.28, 0.018, 0.25);
    for (let i = 0; i <= 3; i++) b(yellow, x + i * 0.75, 0.47, 4.54, 0.065, 0.92, 0.065);
    for (let y of [0.46, 0.91]) b(yellow, x + 1.12, y, 4.54, 2.3, 0.07, 0.07);
  }
  floor.finish();

  // Each moving batch uses one draw call, including the individual peas.
  function flow(
    group: T.Group,
    length: number,
    height: number,
    reverse = false,
    turn = false,
    offset = 0,
  ) {
    const peas = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.065, 0),
      new T.MeshStandardMaterial({ roughness: 0.7 }),
      Math.ceil(length * 34),
    );
    const mat = new T.Matrix4();
    for (let i = 0; i < peas.count; i++)
      peas.setColorAt(i, new T.Color([0x85cc28, 0x579f12, 0xa5df38][i % 3]));
    const lanes = Array.from(
      { length: peas.count },
      (_, i) => (((Math.sin(i * 91.678) * 44534.32) % 1) + 1) % 1,
    );
    peas.frustumCulled = false;
    group.add(peas);
    updates.push((s) => {
      for (let i = 0; i < peas.count; i++) {
        const along = ((i * 0.618034 * length + s * 0.57) % length) - length / 2;
        const across = (lanes[i] - 0.5) * 1.12;
        peas.setMatrixAt(
          i,
          mat.makeTranslation(
            offset + (turn ? across : reverse ? -along : along),
            height + 0.018 * Math.sin(i),
            turn ? along : across,
          ),
        );
      }
      peas.instanceMatrix.needsUpdate = true;
    });
  }
  const pixels = new Uint8Array(32 * 32);
  for (let i = 0; i < pixels.length; i++)
    pixels[i] =
      255 * Math.max(0, 1 - Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16) ** 2;
  const rgba = new Uint8Array(32 * 32 * 4).fill(255);
  pixels.forEach((v, i) => (rgba[i * 4 + 3] = v));
  const haze = new T.DataTexture(rgba, 32, 32);
  haze.needsUpdate = true;
  function vapour(group: T.Group, x: number, y: number, steam: boolean) {
    const count = 38,
      points = new T.BufferGeometry(),
      positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
    points.setAttribute('position', positions);
    const cloud = new T.Points(
      points,
      new T.PointsMaterial({
        color: steam ? 0xffffff : 0xcaf6ff,
        size: 1.75,
        map: haze,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    cloud.frustumCulled = false;
    cloud.raycast = () => {};
    group.add(cloud);
    updates.push((s) => {
      for (let i = 0; i < count; i++) {
        const phase = (i / count + s * 0.53) % 1;
        positions.setXYZ(
          i,
          x + 0.21 * Math.sin(i * 3 + s) + phase * 0.42,
          y + phase * (steam ? 1.5 : 0.85),
          0.42 * Math.cos(i * 13 + phase),
        );
      }
      positions.needsUpdate = true;
    });
  }
  function machine(id: Station, x: number, z: number, length: number) {
    const p = f.part(hall, x, 0, z, id),
      { group, box: b, tube: t } = p;
    const turn = id === 'drain';
    const width = turn ? 1.44 : length,
      depth = turn ? length : 1.46;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const a = i * (width / 2 - 0.17),
          d = j * (depth / 2 - 0.16);
        b(steel, a, 0.51, d, 0.12, 1, 0.12);
        b(black, a, 0.08, d, 0.21, 0.15, 0.21);
      }
    b(dark, 0, 0.89, 0, width, 0.26, depth, 0.065);
    b(belt, 0, 1.055, 0, width, 0.09, depth, 0.04);
    for (const side of [-1, 1])
      b(
        steel,
        turn ? side * 0.7 : 0,
        1.07,
        turn ? 0 : side * 0.7,
        turn ? 0.07 : width,
        0.24,
        turn ? depth : 0.07,
      );
    function panel(a: number, y: number, d: number) {
      b(dark, a, y, d, 0.49, 0.59, 0.13, 0.04);
      b(0x53d5ed, a, y + 0.08, d + 0.07, 0.36, 0.25, 0.02);
      for (let i = -1; i <= 1; i++)
        b(
          [green, yellow, orange][i + 1],
          a + i * 0.14,
          y - 0.16,
          d + 0.08,
          0.075,
          0.075,
          0.04,
          0.025,
        );
    }
    function lamp(a: number, y: number, d: number) {
      t(black, a, y + 0.2, d, 0.046, 0.4);
      t(orange, a, y + 0.4, d, 0.084, 0.13);
      const bulb = f.part(group, a, y + 0.55, d);
      bulb.tube(green, 0, 0, 0, 0.086, 0.16);
      bulb.finish();
      updates.push((s) => (bulb.group.visible = (s + x + 10) % 3 > 0.2));
    }
    switch (id) {
      case 'hopper':
        t(steel, 0, 1.94, 0, 0.4, 1.46, 1.28);
        t(belt, 0, 2.69, 0, 1.32, 0.15);
        t(0x659c20, 0, 2.78, 0, 1.24, 0.03);
        for (let i = 0; i < 175; i++) {
          const r = 1.16 * Math.sqrt(i / 175);
          p.add(
            new T.IcosahedronGeometry(0.098, 0),
            i % 2 ? mint : 0x96cf27,
            Math.sin(i * 2.4) * r,
            2.82 + 0.13 * (1.16 - r),
            Math.cos(i * 2.4) * r,
          );
        }
        panel(-0.48, 1, 0.8);
        flow(group, length, 1.17);
        break;
      case 'sorter':
        for (const side of [-1, 1]) b(white, 0, 1.66, side * 0.77, 1.22, 1.8, 0.19, 0.05);
        b(belt, 0, 2.59, 0, 1.35, 0.35, 1.84, 0.07);
        b(0x65eceb, 0, 2.29, 0, 0.12, 0.1, 1.42);
        panel(0, 1.94, 0.88);
        lamp(0.49, 2.75, 0.52);
        flow(group, length, 1.17);
        break;
      case 'washer':
      case 'cooler': {
        const washing = id === 'washer';
        b(steel, 0, 0.72, 0, length, 0.88, 1.85, 0.1);
        for (const side of [-1, 1]) b(glass, 0, 1.28, side * 0.91, length, 0.56, 0.05);
        const bath = f.part(group);
        bath.box(water, 0, 1.26, 0, length - 0.06, 0.24, 1.71, 0.04);
        bath.finish();
        updates.push((s) => (bath.group.position.y = 0.028 * Math.sin(s * 5)));
        flow(group, length, 1.42);
        for (let i = -1; i <= 1; i++) {
          const a = i * length * 0.33;
          if (washing) {
            for (let side of [-1, 1]) t(steel, a, 1.93, side * 0.88, 0.045, 1.21);
            b(blue, a, 2.52, 0, 0.13, 0.13, 1.9, 0.05);
            const spray = f.part(group);
            for (let j = -2; j <= 2; j++) {
              t(steel, a, 2.39, j * 0.31, 0.062, 0.16);
              for (let k = 0; k < 4; k++)
                spray.tube(0x8be4ff, a, 1.53 + k * 0.2, j * 0.31, 0.024, 0.13);
            }
            spray.finish();
            updates.push((s) => (spray.group.position.y = 0.2 - ((s * 1.6) % 0.2)));
          } else b(white, a, 1.42, -0.8, 0.12, 0.3, 0.2);
        }
        panel(0, 0.8, 0.97);
        break;
      }
      case 'blancher':
        b(steel, 0, 1.51, 0, length - 0.16, 2.3, 1.95, 0.19);
        for (let i = -1; i <= 1; i++) {
          b(dark, i * 0.91, 1.61, 0.98, 0.79, 0.69, 0.08, 0.08);
          b(0x7dacae, i * 0.91, 1.61, 1.03, 0.65, 0.53, 0.06, 0.05);
        }
        b(orange, 0, 2.24, 1, length - 0.25, 0.16, 0.06);
        t(steel, 0, 2.99, 0, 0.23, 0.76);
        t(dark, 0, 3.38, 0, 0.26, 0.08);
        vapour(group, 0, 3.41, true);
        lamp(1.17, 2.65, 0.61);
        panel(-1, 0.8, 1);
        break;
      case 'drain':
        for (let i = 0; i < 28; i++)
          b(steel, 0, 1.11, (i * length) / 28 - length / 2, 1.38, 0.05, 0.058);
        b(orange, 0.76, 0.78, 0, 0.37, 0.4, 0.59, 0.08);
        flow(group, length, 1.21, false, true);
        updates.push((s) => (group.position.z = z + 0.036 * Math.sin(s * 36)));
        break;
      case 'iqf':
        b(ice, 0, 1.55, 0, length - 0.66, 2.82, 2.3, 0.1);
        for (let i = -1; i <= 1; i++) {
          b(white, i * 1.13, 1.53, 1.15, 1.1, 2.49, 0.12, 0.035);
          b(dark, i * 1.13 + 0.39, 1.52, 1.23, 0.07, 0.43, 0.09);
          t(dark, i * 1.12, 2.99, 0, 0.49, 0.16);
          for (let j = -3; j <= 3; j++) b(steel, i * 1.12 + j * 0.11, 3.09, 0, 0.043, 0.045, 0.66);
        }
        for (let i of [-1, 1]) b(black, i * (length / 2 - 0.32), 1.37, 0, 0.06, 0.56, 1.33);
        lamp(-1.48, 2.96, 0.79);
        panel(-1.1, 2.12, 1.26);
        flow(group, length, 1.17, true);
        vapour(group, length / 2 - 0.14, 1.21, false);
        break;
      case 'weigher':
        t(steel, 0, 1.74, 0, 0.29, 1, 1.06);
        for (let i = 0; i < 10; i++) {
          const a = Math.sin((i * Math.PI) / 5) * 0.81,
            d = Math.cos((i * Math.PI) / 5) * 0.81;
          t(steel, a, 2.32, d, 0.16, 0.57, 0.27);
          t(dark, a, 2.62, d, 0.23, 0.05);
        }
        t(belt, 0, 2.71, 0, 0.32, 0.58, 0.67);
        t(mint, 0, 3, 0, 0.62, 0.03);
        for (let k = 0; k < 48; k++)
          p.add(
            new T.IcosahedronGeometry(0.076, 0),
            k % 2 ? mint : 0x96cf27,
            Math.sin(k * 2.4) * Math.sqrt(k) * 0.08,
            3.05,
            Math.cos(k * 2.4) * Math.sqrt(k) * 0.08,
          );
        flow(group, length, 1.17, true);
        break;
      case 'bagger':
        flow(group, 2.35, 1.17, true, false, 1.175);
        for (let i of [-1, 1])
          for (let j of [-1, 1]) b(dark, i * 0.72, 1.77, j * 0.73, 0.11, 2.43, 0.11);
        b(white, 0, 2.85, 0, 1.69, 0.55, 1.72, 0.09);
        b(belt, 0, 2.85, 0.88, 1.62, 0.25, 0.07);
        b(glass, 0, 1.86, 0.77, 1.37, 1.36, 0.055);
        t(steel, 0, 2.17, 0, 0.22, 0.93);
        panel(0.69, 2.23, 0.86);
        lamp(-0.63, 3.1, 0.41);
        for (let i = 0; i < 4; i++) {
          const bag = f.part(group);
          bag.box(white, 0, 1.25, 0, 0.65, 0.28, 0.91, 0.12);
          bag.box(belt, 0, 1.39, 0, 0.39, 0.025, 0.78, 0.012);
          bag.tube(mint, 0, 1.41, 0, 0.14, 0.02);
          bag.finish();
          updates.push((s) => (bag.group.position.x = -((s * 0.58 + i * 0.88) % 3.52)));
        }
        break;
      case 'cold':
        b(ice, 0, 1.76, 0, 3.07, 3.52, 2.74, 0.12);
        for (let side of [-1, 1]) {
          b(white, side * 0.72, 1.51, 1.38, 1.39, 2.83, 0.13, 0.045);
          b(dark, side * 0.17, 1.64, 1.49, 0.075, 0.63, 0.1);
        }
        for (let i = 0; i < 16; i++) b(black, i * 0.11 - 0.85, 3.2, 1.4, 0.052, 0.23, 0.05);
        panel(-1.1, 2.13, 1.5);
        for (let i = 0; i < 6; i++) b(0xb87537, 1.79 + i * 0.3, 0.17, 1.32, 0.26, 0.28, 0.99);
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++) {
            b(0xce9852, 2.04 + j * 0.87, 0.53 + i * 0.51, 1.32, 0.83, 0.49, 0.95, 0.02);
            b(belt, 2.04 + j * 0.87, 0.53 + i * 0.51, 1.8, 0.49, 0.23, 0.03);
          }
    }
    p.finish();
  }
  machine('hopper', -6.65, -2.62, 2.7);
  machine('sorter', -3.98, -2.62, 2.64);
  machine('washer', -0.97, -2.62, 3.38);
  machine('blancher', 2.32, -2.62, 3.2);
  machine('cooler', 5.65, -2.62, 3.46);
  machine('drain', 6.65, 0, 3.78);
  machine('iqf', 4.39, 2.62, 4.52);
  machine('weigher', 0.89, 2.62, 2.48);
  machine('bagger', -2.7, 2.62, 4.7);
  machine('cold', -6.58, 2.62, 3.06);
  function animate(time: number) {
    for (const update of updates) update(time / 1000);
  }
  animate(0);
  return { ...f, levels: [hall], animate };
}
export const vegetables: Facility = {
  title: 'Frozen Vegetables Digital Twin',
  machines: stations,
  floors: ['All floors'],
  build: vegetablePlant,
  camera: () => ({ target: [0, 1.55, 0], direction: [0.34, 0.9, 1], distance: 33, width: 38 }),
};
