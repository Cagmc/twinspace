import Ajv, { type ValidateFunction } from 'ajv';
import type { SceneNode, Model, Descriptor, CameraPose } from './descriptor';
import factoryJson from '../../../Twinspace.Api/Data/schemas/factory.json' with { type: 'json' };
import schema from '../../../Twinspace.Api/Data/schemas/model.json' with { type: 'json' };
const ajv = new Ajv({ allErrors: true });
export const factorySchema = ajv.compile(factoryJson);
export const modelSchema = ajv.compile(schema);
const resolved = structuredClone(schema);
Object.assign(resolved.definitions, { token: false });
export const numericSchema = ajv.compile(resolved);

export function check(validate: ValidateFunction, data: unknown) {
  if (validate(data)) return;
  const errors = validate.errors!;
  const depth = Math.max(...errors.map((e) => e.instancePath.length));
  throw Error(ajv.errorsText(errors.filter((e) => e.instancePath.length === depth).slice(0, 5)));
}
export function unique(items: string[], label: string) {
  const seen = new Set();
  for (const key of items) {
    if (seen.has(key)) throw Error('Duplicate ' + label + ' ' + key);
    seen.add(key);
  }
}
export function inspect(node: Model | SceneNode) {
  if (
    'type' in node &&
    node.type === 'mesh' &&
    (node.indices.length % 3 || node.indices.some((i) => i >= node.vertices.length))
  )
    throw Error('Invalid triangle indices');
  if ('repeat' in node && (node.repeat?.grid?.reduce((a, b) => a * b) ?? 0) > 100000)
    throw Error('Grid is too large');
  for (const a of node.animations ?? []) {
    if (
      a.type === 'path' &&
      a.points.some((p, i) => i && p.every((v, k) => v === a.points[i - 1][k]))
    )
      throw Error('Path contains a zero-length segment');
    if (
      a.type === 'keyframes' &&
      a.frames.some(
        ([t, value], i) =>
          (i ? t <= a.frames[i - 1][0] : t !== 0) ||
          typeof value !== (a.property === 'visible' ? 'boolean' : 'number'),
      )
    )
      throw Error('Keyframes must start at zero, increase in time and match the property type');
  }
  if ('children' in node) node.children.forEach(inspect);
}
export function checkFloors(floors: Descriptor['floors'], camera: CameraPose) {
  unique(
    floors.map((f) => f.id),
    'floor id',
  );
  unique(['All floors', ...floors.map((f) => f.name)], 'floor name');
  const machines = floors.flatMap((f) => f.machines);
  unique(
    machines.map((m) => m.id),
    'machine id',
  );
  for (const m of machines)
    unique(
      m.metrics.map((metric) => metric.label),
      'metric on ' + m.id,
    );
  for (const c of [camera, ...floors.map((f) => f.camera).filter(Boolean)])
    if (c?.direction.every((n) => n === 0)) throw Error('Camera direction must be nonzero');
}
