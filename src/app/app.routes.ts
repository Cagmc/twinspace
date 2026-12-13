import { Routes } from '@angular/router';
import { Home } from './home';
export const routes: Routes = [
  { path: '', component: Home, title: 'Twinspace · Digital twins' },
  {
    path: 'bakery',
    resolve: { facility: () => import('./plant').then((m) => m.bakery) },
    loadComponent: () => import('./twin').then((m) => m.Twin),
    title: 'Bakery Digital Twin · Twinspace',
  },
  {
    path: 'vegetables',
    title: 'Frozen Vegetables Digital Twin · Twinspace',
    resolve: { facility: () => import('./vegetables').then((m) => m.vegetables) },
    loadComponent: () => import('./twin').then((m) => m.Twin),
  },
  { path: '**', redirectTo: '' },
];
