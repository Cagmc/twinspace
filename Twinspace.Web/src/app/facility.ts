import type * as T from 'three';
import type { CameraPose, Machine } from './descriptor';
export type View = string;
export function readings(machine: Pick<Machine, 'metrics'>) {
  return machine.metrics.map(({ label, value, unit, variation }) => ({
    label,
    unit,
    value: (value + (Math.random() * 2 - 1) * variation).toFixed(variation % 1 ? 1 : 0),
  }));
}
export interface Facility {
  title: string;
  floors: View[];
  machines: Map<string, Machine & { floor: string }>;
  build(scene: T.Scene): {
    levels: T.Group[];
    targets: ReadonlyMap<string, T.Group>;
    materials: Set<T.MeshStandardMaterial>;
    animate(time: number): void;
  };
  camera(view: View): CameraPose;
}
