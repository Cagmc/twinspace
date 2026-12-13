import { unit, View } from './facility';
export const floors: View[] = ['All floors', 'Ground floor', 'First floor'];
const ground = 'Ground floor',
  upper = 'First floor';
export const machines = {
  mixer: unit(
    'Dough Mixer 01',
    ground,
    ['Mixing speed', 85, 'rpm', 3],
    ['Batch weight', 120, 'kg', 0],
    ['Dough temperature', 24, '°C', 1],
  ),
  divider: unit(
    'Dough Divider 01',
    ground,
    ['Piece weight', 450, 'g', 2],
    ['Throughput', 850, 'pcs/h', 10],
    ['Hopper level', 72, '%', 3],
  ),
  belt: unit(
    'Feed Conveyor 01',
    ground,
    ['Belt speed', 12, 'm/min', 1],
    ['Motor load', 64, '%', 3],
    ['Throughput', 840, 'pcs/h', 8],
  ),
  oven: unit(
    'Industrial Oven 01',
    ground,
    ['Temperature', 218, '°C', 2],
    ['Target temperature', 220, '°C', 0],
    ['Production', 840, 'loaves/h', 10],
    ['Power consumption', 42.6, 'kW', 0.6],
    ['Utilization', 94, '%', 2],
  ),
  cooling: unit(
    'Cooling Conveyor 01',
    ground,
    ['Belt speed', 9, 'm/min', 1],
    ['Exit temperature', 32, '°C', 2],
    ['Fan speed', 970, 'rpm', 15],
  ),
  freezer: unit(
    'Industrial Freezer 01',
    upper,
    ['Temperature', -22, '°C', 1],
    ['Target temperature', -22, '°C', 0],
    ['Power consumption', 16, 'kW', 1],
  ),
  storage: unit(
    'Cold Storage 01',
    upper,
    ['Temperature', 4, '°C', 1],
    ['Humidity', 65, '%', 2],
    ['Capacity used', 82, '%', 1],
  ),
  pack: unit(
    'Packaging Machine 01',
    upper,
    ['Throughput', 835, 'packs/h', 9],
    ['Film remaining', 68, '%', 2],
    ['Seal temperature', 155, '°C', 2],
  ),
  racks: unit(
    'Storage Racks 01',
    upper,
    ['Occupied bays', 8, 'of 9', 0],
    ['Load', 615, 'kg', 5],
    ['Humidity', 48, '%', 1],
  ),
  pallet: unit(
    'Pallet Loading 01',
    upper,
    ['Pallet weight', 284, 'kg', 6],
    ['Dispatch queue', 3, 'pallets', 0],
    ['Loading rate', 14, 'pallets/h', 1],
  ),
};
export type Id = keyof typeof machines;
export const ids = Object.keys(machines) as Id[];
export function visible(id: Id, view: View) {
  return view === 'All floors' || machines[id].floor === view;
}
