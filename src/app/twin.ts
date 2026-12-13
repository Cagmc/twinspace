import {
  Component,
  ElementRef,
  viewChild,
  signal,
  computed,
  afterNextRender,
  DestroyRef,
  inject,
  input,
} from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Icon } from './icon';
import { Facility, View, readings } from './facility';
import { createViewer } from './viewer';
@Component({
  selector: 'factory-twin',
  imports: [RouterLink, Icon],
  templateUrl: './twin.html',
  styleUrl: './twin.scss',
  host: { '(window:keydown.escape)': 'viewer?.choose(null)' },
})
export class Twin {
  facility = input.required<Facility>();
  canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  viewer?: ReturnType<typeof createViewer>;
  floor = signal<View>('All floors');
  error = signal(false);
  id = signal<string | null>(null);
  tick = signal(0);
  machine = computed(() => (this.id() ? this.facility().machines.get(this.id()!) : null));
  metrics = computed(() => {
    this.tick();
    return this.machine() ? readings(this.machine()!) : [];
  });
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      try {
        this.viewer = createViewer(this.canvas().nativeElement, this.facility(), (id) =>
          this.id.set(id),
        );
      } catch (e) {
        console.error(e);
        this.error.set(true);
        return;
      }
      const timer = setInterval(() => this.tick.update((n) => n + 1), 3000);
      destroy.onDestroy(() => {
        clearInterval(timer);
        this.viewer?.dispose();
      });
    });
  }
}

// A parameter change reuses the route. Recreate the canvas and its resources
// whenever the resolver supplies a different scene.
@Component({
  imports: [Twin, AsyncPipe, RouterLink],
  template: ` @if (data | async; as route) {
    @if (route['facility']) {
      @for (facility of [route['facility']]; track facility) {
        <factory-twin [facility]="facility" />
      }
    } @else {
      <main role="alert">
        Unable to load this factory or one of its models.
        <a routerLink="/">Back to digital twins</a>
      </main>
    }
  }`,
  styles: 'main { padding: 3rem; text-align:center }',
})
export class FactoryPage {
  data = inject(ActivatedRoute).data;
}
