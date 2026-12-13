import type * as T from 'three';
export type Floor = 'Ground floor' | 'First floor';
export type View = Floor | 'All floors';
type Metric = [string, number, string, number];
export function unit(name: string, floor: Floor, ...metrics: Metric[]) {
  return { name, floor, metrics };
}
export function readings(machine: ReturnType<typeof unit>) {
  return machine.metrics.map(([label, base, unit, range]) => ({
    label,
    unit,
    value: (base + (Math.random() * 2 - 1) * range).toFixed(range % 1 ? 1 : 0),
  }));
}
export interface Facility {
  title: string;
  floors: View[];
  machines: Record<string, ReturnType<typeof unit>>;
  build(scene: T.Scene): {
    levels: T.Group[];
    targets: ReadonlyMap<string, T.Group>;
    materials: Map<number, T.MeshStandardMaterial>;
    animate(time: number): void;
  };
  camera(view: View): {
    target: T.Vector3Tuple;
    direction: T.Vector3Tuple;
    distance: number;
    width: number;
  };
}
