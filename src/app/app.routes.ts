import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RedirectCommand, Router, Routes } from '@angular/router';
import { Home } from './home';
import { catalog } from './catalog.generated';
const card = (route: ActivatedRouteSnapshot) =>
  catalog.find((c) => c.id === route.paramMap.get('factoryId'));
export const routes: Routes = [
  { path: '', component: Home, title: 'Twinspace · Digital twins' },
  {
    path: ':factoryId',
    title: (route) => card(route)?.title + ' · Twinspace',
    resolve: {
      facility: (route: ActivatedRouteSnapshot) => {
        const item = card(route);
        if (!item) return new RedirectCommand(inject(Router).parseUrl('/'));
        return import('./loader').then((m) => m.loadFacility(item.file));
      },
    },
    loadComponent: () => import('./twin').then((m) => m.FactoryPage),
  },
  { path: '**', redirectTo: '' },
];
