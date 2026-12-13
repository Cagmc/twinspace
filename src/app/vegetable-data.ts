import { unit } from './facility';
const floor = 'Ground floor';
export const stations = {
  hopper: unit(
    'Receiving Hopper 01',
    floor,
    ['Fill level', 74, '%', 3],
    ['Feed rate', 2580, 'kg/h', 20],
    ['Product temperature', 9, '°C', 1],
  ),
  sorter: unit(
    'Optical Sorter 01',
    floor,
    ['Throughput', 2580, 'kg/h', 20],
    ['Rejection rate', 3.1, '%', 0.2],
    ['Belt speed', 8, 'm/min', 0.2],
  ),
  washer: unit(
    'Vegetable Washer 01',
    floor,
    ['Water flow', 180, 'L/min', 4],
    ['Water temperature', 12, '°C', 1],
    ['Spray pressure', 2.4, 'bar', 0.1],
  ),
  blancher: unit(
    'Blanching Tunnel 01',
    floor,
    ['Water temperature', 95, '°C', 1],
    ['Residence time', 90, 's', 2],
    ['Throughput', 2500, 'kg/h', 18],
  ),
  cooler: unit(
    'Water Cooler 01',
    floor,
    ['Water flow', 230, 'L/min', 6],
    ['Water temperature', 5, '°C', 1],
    ['Product exit temperature', 12, '°C', 1],
  ),
  drain: unit(
    'Dewatering Conveyor 01',
    floor,
    ['Vibration frequency', 24, 'Hz', 1],
    ['Motor current', 4.2, 'A', 0.2],
    ['Throughput', 2500, 'kg/h', 18],
  ),
  iqf: unit(
    'IQF Freezer 01',
    floor,
    ['Air temperature', -35, '°C', 1],
    ['Product exit temperature', -19, '°C', 0.5],
    ['Throughput', 2500, 'kg/h', 18],
    ['Belt speed', 3.2, 'm/min', 0.1],
    ['Power consumption', 185, 'kW', 4],
    ['Utilization', 92, '%', 2],
  ),
  weigher: unit(
    'Multihead Weigher 01',
    floor,
    ['Target weight', 500, 'g', 0],
    ['Measured weight', 502, 'g', 2],
    ['Weighing rate', 83, 'bags/min', 1],
  ),
  bagger: unit(
    'Packaging Machine 01',
    floor,
    ['Output', 83, 'bags/min', 1],
    ['Film remaining', 62, '%', 1],
    ['Seal temperature', 158, '°C', 2],
  ),
  cold: unit(
    'Frozen Storage 01',
    floor,
    ['Room temperature', -21, '°C', 1],
    ['Target temperature', -21, '°C', 0],
    ['Capacity used', 67, '%', 1],
  ),
};
export type Station = keyof typeof stations;
