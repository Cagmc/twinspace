import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '@if (router.currentNavigation()) { <p role="status">Loading…</p> } <router-outlet />',
  styles:
    'p { position: fixed; top: 0; left: 50%; transform: translateX(-50%); padding: 10px 20px; border-radius: 12px; background: white; z-index: 20 }',
})
export class App {
  router = inject(Router);
}
