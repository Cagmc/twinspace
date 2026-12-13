import * as T from 'three';
import {
  instantiate,
  type Descriptor,
  type Library,
  type Repeat,
  type SceneNode,
} from './descriptor';
import type { Facility } from './facility';
import { animate, flow, particles, type Update } from './animation';
import { batch, createMaterial, geometry } from './model';

export function offsets(r?: Repeat): T.Vector3Tuple[] {
  if (r?.positions) return r.positions;
  const [x, y, z] = r?.grid ?? [r?.count ?? 1, 1, 1],
    step = r?.step ?? [0, 0, 0];
  return Array.from({ length: x * y * z }, (_, i) => {
    if (!r?.grid && !r?.radius) return [step[0] * i, step[1] * i, step[2] * i];
    const angle = (2 * Math.PI * i) / x;
    if (r?.radius) return [Math.sin(angle) * r.radius, 0, Math.cos(angle) * r.radius];
    return [
      step[0] * (i % x),
      step[1] * (Math.floor(i / x) % y),
      step[2] * Math.floor(i / (x * y)),
    ];
  });
}
export function build(
  scene: T.Scene,
  factory: Descriptor,
  library: Library,
  options: { editing?: boolean; rest?: boolean; modelRoot?: boolean } = {},
) {
  const { editing, rest, modelRoot } = options;
  const handles = new Map<string, T.Object3D>();
  const targets = new Map<string, T.Group>(),
    materials = new Set<T.MeshStandardMaterial>(),
    updates: Update[] = [];
  const shared = new Map<string, T.MeshStandardMaterial>();
  function add(
    parent: T.Group,
    node: SceneNode,
    phase = 0,
    shadow = true,
    cache = shared,
    path?: (string | number)[],
  ) {
    offsets(node.repeat).forEach((delta, i) => {
      const time = phase + i * (node.repeat?.phase ?? 0);
      const model = node.model ? instantiate(library.get(node.model)!, node.parameters) : undefined;
      const animations = [...(model?.animations ?? []), ...(node.animations ?? [])];
      const local = animations.some(
        (a) =>
          a.type === 'keyframes' &&
          ['opacity', 'metalness', 'roughness', 'emissiveIntensity'].includes(a.property),
      )
        ? new Map<string, T.MeshStandardMaterial>()
        : cache;
      const cast = node.castShadow ?? shadow;
      let o: T.Object3D;
      if (model || node.type === 'group') {
        const group = new T.Group();
        const children = model?.children ?? (node.type === 'group' ? node.children : []);
        children.forEach((child, index) =>
          add(
            group,
            child,
            time,
            cast,
            local,
            path && (!model || !path.length) ? [...path, 'children', index] : undefined,
          ),
        );
        o = group;
      } else if (node.type === 'flow') o = flow(node, updates, time);
      else if (node.type === 'particles') o = particles(node, updates, time);
      else if (node.type === 'light')
        o = new T.PointLight(node.color, node.intensity, node.distance);
      else if (node.type) {
        const spec = node.material ?? 'white',
          key = JSON.stringify([spec, cast]);
        if (!local.has(key)) {
          const mat = createMaterial(spec);
          mat.userData['castShadow'] = cast && spec !== 'glass';
          local.set(key, mat);
          materials.add(mat);
        }
        const mesh = new T.Mesh(geometry(node), local.get(key));
        mesh.castShadow = mesh.material.userData['castShadow'];
        mesh.receiveShadow = true;
        o = mesh;
      } else throw Error('Expected model or shape');
      if (node.position) o.position.fromArray(node.position);
      o.position.add(new T.Vector3(...delta));
      if (node.rotation)
        o.rotation.set(...(node.rotation.map(T.MathUtils.degToRad) as T.Vector3Tuple));
      if (node.scale) o.scale.fromArray(node.scale);
      if (animations.length && !rest) {
        if (!editing && o instanceof T.Group) batch(o);
        for (const a of animations) updates.push(animate(o, a, time));
        o.userData['animated'] = true;
      }
      if (editing && path) {
        o.userData['path'] = path;
        o.userData['offset'] = delta;
        if (!handles.has(JSON.stringify(path))) handles.set(JSON.stringify(path), o);
      }
      parent.add(o);
    });
  }
  const levels = factory.floors.map((f, index) => {
    const level = new T.Group();
    level.position.y = f.elevation;
    scene.add(level);
    f.objects.forEach((object, i) =>
      add(
        level,
        object,
        0,
        true,
        shared,
        editing ? (modelRoot ? [] : ['floors', index, 'objects', i]) : undefined,
      ),
    );
    if (!editing) batch(level);
    for (const [i, machine] of f.machines.entries()) {
      const group = new T.Group();
      group.userData['id'] = machine.id;
      level.add(group);
      targets.set(machine.id, group);
      add(group, machine, 0, true, shared, editing ? ['floors', index, 'machines', i] : undefined);
      if (!editing) batch(group);
    }
    return level;
  });
  function tick(ms: number) {
    for (const update of updates) update(ms / 1000);
  }
  tick(0);
  return { handles, levels, targets, materials, animate: tick };
}

export function createFacility(factory: Descriptor, library: Library): Facility {
  const machines: Facility['machines'] = new Map();
  for (const floor of factory.floors)
    for (const m of floor.machines) machines.set(m.id, { ...m, floor: floor.name });
  return {
    title: factory.title,
    machines,
    floors: [
      'All floors',
      ...(factory.floors.length > 1 ? factory.floors.map((f, index) => f.name) : []),
    ],
    camera: (view) => factory.floors.find((f) => f.name === view)?.camera ?? factory.camera,
    build: (scene) => build(scene, factory, library),
  };
}
