import { inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RedirectCommand, Router, Routes } from '@angular/router';
import { Home } from './home';

export const routes: Routes = [
  { path: '', component: Home, title: 'Twinspace · Digital twins' },
  {
    path: 'manage/descriptors',
    title: 'Manage descriptors · Twinspace',
    loadComponent: () => import('./editor').then((m) => m.Editor),
    canDeactivate: [(component) => component.canLeave()],
  },
  {
    path: ':factoryId',
    resolve: {
      facility: async (route: ActivatedRouteSnapshot) => {
        const router = inject(Router);
        const title = inject(Title);
        const id = route.paramMap.get('factoryId')!;
        if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) return new RedirectCommand(router.parseUrl('/'));
        try {
          const { loadFacility } = await import('./loader');
          const facility = await loadFacility(id);
          if (!facility) return new RedirectCommand(router.parseUrl('/'));
          title.setTitle(facility.title + ' · Twinspace');
          return facility;
        } catch {
          title.setTitle('Unable to load factory · Twinspace');
          return null;
        }
      },
    },
    loadComponent: () => import('./twin').then((m) => m.FactoryPage),
  },
  { path: '**', redirectTo: '' },
];
