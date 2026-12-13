import * as T from 'three';
import type { Animation, Flow, Particles } from './descriptor';
export type Update = (seconds: number) => void;
const wrap = (t: number, duration: number) => ((t % duration) + duration) % duration;

export function animate(object: T.Object3D, a: Animation, offset: number): Update {
  const phase = offset + (a.phase ?? 0);
  let update: Update;
  switch (a.type) {
    case 'rotate': {
      const start = object.rotation[a.axis];
      update = (t) =>
        (object.rotation[a.axis] = start + T.MathUtils.degToRad(t * a.degreesPerSecond));
      break;
    }
    case 'move':
    case 'oscillate': {
      const start = object.position[a.axis];
      update = (t) =>
        (object.position[a.axis] =
          start +
          (a.type === 'move'
            ? t * a.speed
            : a.amplitude * Math.sin(t * a.frequency * 2 * Math.PI)));
      break;
    }
    case 'path': {
      const origin = object.position.clone(),
        points = a.points.map((p) => new T.Vector3(...p));
      const lengths = points.slice(1).map((p, i) => p.distanceTo(points[i]));
      const length = lengths.reduce((s, n) => s + n, 0);
      const axis = a.axis ?? 'x',
        scale = object.scale[axis];
      update = (t) => {
        const distance = wrap(t * a.speed, length);
        let d = distance,
          i = 0;
        while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
        object.position.lerpVectors(points[i], points[i + 1], d / lengths[i]).add(origin);
        if (a.taper)
          object.scale[axis] =
            scale * Math.max(0.001, Math.min(1, distance / a.taper, (length - distance) / a.taper));
      };
      break;
    }
    case 'keyframes': {
      const { frames, property } = a,
        duration = frames.at(-1)![0];
      const [field, axis] = property.split('.') as [
        'position' | 'rotation' | 'scale',
        'x' | 'y' | 'z',
      ];
      const materials = new Set<T.MeshStandardMaterial>();
      if (!axis && property !== 'visible')
        object.traverse((o) => {
          if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
            if (property === 'opacity') o.material.transparent = true;
            materials.add(o.material);
          }
        });
      update = (t) => {
        const time = a.loop === false ? T.MathUtils.clamp(t, 0, duration) : wrap(t, duration);
        let i = 1;
        while (i < frames.length - 1 && frames[i][0] <= time) i++;
        const [start, from] = frames[i - 1],
          [end, to] = frames[i];
        if (property === 'visible') {
          object.visible = Boolean(time >= end ? to : from);
          return;
        }
        const value = T.MathUtils.lerp(+from, +to, (time - start) / (end - start));
        if (axis) object[field][axis] = field === 'rotation' ? T.MathUtils.degToRad(value) : value;
        else
          for (const m of materials)
            m[property as 'opacity' | 'roughness' | 'metalness' | 'emissiveIntensity'] = value;
      };
      break;
    }
  }
  return (t) => update(t + phase);
}

export function flow(n: Flow, updates: Update[], phase: number) {
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(n.radius),
    new T.MeshStandardMaterial({ roughness: 0.7 }),
    n.count,
  );
  mesh.frustumCulled = false;
  const matrix = new T.Matrix4();
  const lanes = Array.from({ length: n.count }, (_, i) => {
    mesh.setColorAt(i, new T.Color(n.colors[i % n.colors.length]));
    return (wrap(Math.sin(i * 91.678) * 44534.32, 1) - 0.5) * n.width;
  });
  updates.push((t) => {
    for (let i = 0; i < n.count; i++) {
      const along =
        (wrap(i * 0.618034 * n.length + (t + phase) * Math.abs(n.speed), n.length) - n.length / 2) *
        Math.sign(n.speed);
      mesh.setMatrixAt(
        i,
        matrix.makeTranslation(
          n.axis === 'x' ? along : lanes[i],
          n.jitter * Math.sin(i),
          n.axis === 'z' ? along : lanes[i],
        ),
      );
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return mesh;
}
export function particles(n: Particles, updates: Update[], phase: number) {
  const rgba = new Uint8Array(32 * 32 * 4).fill(255);
  for (let i = 0; i < 1024; i++)
    rgba[i * 4 + 3] =
      255 * Math.max(0, 1 - Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16) ** 2;
  const map = new T.DataTexture(rgba, 32, 32);
  map.needsUpdate = true;
  const points = new T.BufferGeometry(),
    positions = new T.BufferAttribute(new Float32Array(n.count * 3), 3);
  points.setAttribute('position', positions);
  const cloud = new T.Points(
    points,
    new T.PointsMaterial({
      color: n.color,
      size: n.size,
      map,
      transparent: true,
      opacity: n.opacity,
      depthWrite: false,
    }),
  );
  cloud.frustumCulled = false;
  cloud.raycast = () => {};
  updates.push((t) => {
    for (let i = 0; i < n.count; i++) {
      const p = wrap(i / n.count + (t + phase) * n.speed, 1);
      positions.setXYZ(
        i,
        n.spread[0] * Math.sin(i * 3 + t + phase) + p * n.drift[0],
        p * (n.rise + n.drift[1]) + n.spread[1] * Math.sin(i),
        n.spread[2] * Math.cos(i * 13 + p) + p * n.drift[2],
      );
    }
    positions.needsUpdate = true;
  });
  return cloud;
}
