import { Component, input } from '@angular/core';
const paths = {
  leaf: 'M20 3C14 7 3 3 3 14a7 7 0 0 0 7 7C21 21 21 10 20 3ZM3 22 15 10M9 16v-5M9 16h6',
  cube: 'M12 2 22 7.5V17L12 22 2 17V7.5L12 2ZM2 7.5l10 5.3L22 7.5M12 22v-9.2M7 5l10 5.3',
  layers: 'm2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
  machine: 'M3 21V4h4v10l7-5v5l7-5v12ZM7 18h1m3 0h1m3 0h1',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  back: 'M21 12H4m7-7-7 7 7 7',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  close: 'm6 6 12 12M18 6 6 18',
  reset: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.4 9a2.7 2.7 0 1 1 4.1 2.3Q12 12 12 14M12 17v.1',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  wheat:
    'M12 22V10M12 10Q6 6 12 1q6 5 0 9ZM12 14Q4 14 4 7q8 1 8 7Zm0 6q-8 0-8-7 8 1 8 7Zm0-6q8 0 8-7-8 1-8 7Zm0 6q8 0 8-7-8 1-8 7Z',
};
@Component({
  selector: 'ui-icon',
  template:
    '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="paths[name()]"/></svg>',
})
export class Icon {
  paths = paths;
  name = input.required<keyof typeof paths>();
}
