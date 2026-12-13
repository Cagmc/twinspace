import type { Vector3Tuple as Vec } from 'three';

export interface CameraPose {
  target: Vec;
  direction: Vec;
  distance: number;
  width: number;
}
export interface Metric {
  label: string;
  value: number;
  unit: string;
  variation: number;
}
export interface Placement {
  model: string;
  position?: Vec;
  rotation?: Vec;
  scale?: Vec;
  parameters?: Record<string, number>;
}
export interface Machine extends Placement {
  id: string;
  name: string;
  metrics: Metric[];
}
export interface Descriptor {
  version: 1;
  id: string;
  title: string;
  category: string;
  description: string;
  icon?: 'leaf' | 'wheat' | 'cube';
  preview?: string;
  camera: CameraPose;
  floors: {
    id: string;
    name: string;
    elevation: number;
    camera?: CameraPose;
    objects: Placement[];
    machines: Machine[];
  }[];
}
export interface Card extends Pick<Descriptor, 'id' | 'title' | 'description' | 'category'> {
  file: string;
  image: string;
  icon: NonNullable<Descriptor['icon']>;
  count: number;
  floors: number;
}
export type Axis = 'x' | 'y' | 'z';
export type Animation = { phase?: number } & (
  | { type: 'rotate'; axis: Axis; degreesPerSecond: number }
  | { type: 'move'; axis: Axis; speed: number }
  | { type: 'oscillate'; axis: Axis; amplitude: number; frequency: number }
  | { type: 'path'; points: Vec[]; speed: number; taper?: number; axis?: Axis }
  | {
      type: 'keyframes';
      property:
        | 'visible'
        | 'opacity'
        | 'roughness'
        | 'metalness'
        | 'emissiveIntensity'
        | `${'position' | 'rotation' | 'scale'}.${Axis}`;
      frames: [number, number | boolean][];
      loop?: boolean;
    }
);
export type Material =
  | string
  | {
      color: string;
      roughness?: number;
      metalness?: number;
      opacity?: number;
      emissive?: string;
      emissiveIntensity?: number;
    };
export type Shape =
  | { type: 'box'; size: Vec; radius?: number }
  | { type: 'cylinder' | 'cone'; radius: number; top?: number; height: number }
  | { type: 'icosahedron' | 'sphere'; radius: number }
  | { type: 'plane'; size: [number, number] }
  | { type: 'torus'; radius: number; tube: number }
  | { type: 'extrude'; profile: [number, number][]; depth: number }
  | { type: 'mesh'; vertices: Vec[]; indices: number[] };
export interface Flow {
  type: 'flow';
  axis: 'x' | 'z';
  length: number;
  speed: number;
  count: number;
  width: number;
  jitter: number;
  radius: number;
  colors: string[];
}
export interface Particles {
  type: 'particles';
  count: number;
  size: number;
  opacity: number;
  color: string;
  rise: number;
  speed: number;
  spread: Vec;
  drift: Vec;
}
export interface Repeat {
  count?: number;
  step?: Vec;
  grid?: Vec;
  radius?: number;
  positions?: Vec[];
  phase?: number;
}
export type SceneNode = Partial<Placement> & {
  repeat?: Repeat;
  animations?: Animation[];
  castShadow?: boolean;
} & (
    | { type: 'group'; children: SceneNode[] }
    | { type?: undefined; model: string }
    | { type: 'light'; color: string; intensity: number; distance: number }
    | Flow
    | Particles
    | (Shape & { material?: Material })
  );
export interface Model {
  version: 1;
  parameters?: Record<string, number>;
  children: SceneNode[];
  animations?: Animation[];
}
export type Library = Map<string, Model>;

// Parameter tokens are substituted before the renderer receives numeric fields.
export function instantiate(model: Model, overrides: Placement['parameters'] = {}) {
  const defaults = model.parameters ?? {};
  for (const key of Object.keys(overrides))
    if (!Object.hasOwn(defaults, key)) throw Error('Unknown parameter ' + key);
  const params = { ...defaults, ...overrides };
  if (!Object.keys(params).length) return model;
  function resolve(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === 'object') {
      if ('param' in value && typeof value.param === 'string') {
        if (!Object.hasOwn(params, value.param)) throw Error('Undefined parameter ' + value.param);
        return params[value.param];
      }
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
    }
    return value;
  }
  return resolve(model) as Model;
}
export function references(nodes: SceneNode[]): Placement[] {
  return nodes.flatMap((n) =>
    n.model ? [n as Placement] : n.type === 'group' ? references(n.children) : [],
  );
}
export async function loadLibrary(factory: Descriptor, read: (name: string) => Promise<Model>) {
  const pending = new Map<string, Promise<Model>>();
  const library: Library = new Map();
  async function load(name: string, path: string[]) {
    if (path.includes(name)) throw Error('Circular reference: ' + [...path, name].join(' -> '));
    if (library.has(name)) return;
    if (!pending.has(name)) pending.set(name, read(name));
    const model = await pending.get(name)!;
    await Promise.all(references(model.children).map((ref) => load(ref.model, [...path, name])));
    library.set(name, model);
  }
  await Promise.all(
    factory.floors.flatMap((f) => [...f.objects, ...f.machines].map((p) => load(p.model, []))),
  );
  return library;
}
