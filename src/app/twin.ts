import {
  Component,
  ElementRef,
  viewChild,
  signal,
  computed,
  afterNextRender,
  DestroyRef,
  inject,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Icon } from './icon';
import { Facility, View, readings } from './facility';
import { createViewer } from './viewer';
@Component({
  imports: [RouterLink, Icon],
  templateUrl: './twin.html',
  styleUrl: './twin.scss',
  host: { '(window:keydown.escape)': 'viewer?.choose(null)' },
})
export class Twin {
  facility: Facility = inject(ActivatedRoute).snapshot.data['facility'];
  canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  viewer?: ReturnType<typeof createViewer>;
  floors = this.facility.floors;
  floor = signal<View>('All floors');
  error = signal(false);
  id = signal<string | null>(null);
  tick = signal(0);
  machine = computed(() => (this.id() ? this.facility.machines[this.id()!] : null));
  metrics = computed(() => {
    this.tick();
    return this.machine() ? readings(this.machine()!) : [];
  });
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      try {
        this.viewer = createViewer(this.canvas().nativeElement, this.facility, (id) =>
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
