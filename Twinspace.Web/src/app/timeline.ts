import { Component, computed, inject, signal } from '@angular/core';
import { Draft, type Scalar } from './draft';
import { Inspector } from './inspector';
const tracks: Record<string, object> = {
  rotate: { axis: 'y', degreesPerSecond: 90 },
  oscillate: { axis: 'y', amplitude: 0.5, frequency: 1 },
  move: { axis: 'x', speed: 1 },
  path: {
    points: [
      [0, 0, 0],
      [2, 0, 0],
    ],
    speed: 1,
  },
  keyframes: {
    property: 'position.y',
    frames: [
      [0, 0],
      [1, 1],
      [2, 0],
    ],
    loop: true,
  },
};
@Component({
  selector: 'animation-bar',
  template: ` <div class="row">
      <button (click)="d.stop()">Edit pose</button>
      <button (click)="seek(0)">Restart</button>
      <button class="primary" (click)="d.preview.set(true); d.playing.update(toggle)">
        {{ d.playing() ? 'Pause' : 'Play' }}
      </button>
      <output>{{ d.time().toFixed(2) }} s</output>
      <button aria-label="Zoom out timeline" (click)="zoom(0.5)">−</button
      ><button aria-label="Zoom in timeline" (click)="zoom(2)">+</button>
      @if (!d.factory) {
        <select #type aria-label="Animation type">
          @for (t of types; track t) {
            <option>{{ t }}</option>
          }
        </select>
        <button [disabled]="d.locked()" (click)="add(type.value)">+ Track</button>
      }
    </div>
    <div class="scroll">
      <div class="ruler" [style.width.px]="duration() * scale()">
        <input
          aria-label="Scrub seconds"
          type="range"
          min="0"
          [max]="duration()"
          step=".01"
          [value]="d.time()"
          (input)="seek($any($event.target).valueAsNumber)"
        />
        <div class="ticks" [style.background-size]="scale() + 'px 100%'">
          @for (s of seconds(); track s) {
            <small [style.left.px]="s * scale()">{{ s }}s</small>
          }
        </div>
        @for (a of animations(); track $index; let i = $index) {
          <div
            class="lane"
            [class.keyed]="a.frames"
            [class.active]="i === d.track()"
            (click)="d.track.set(i)"
          >
            <button (click)="d.track.set(i)">
              {{ i + 1 }} {{ a.type }} {{ a.property ?? a.axis }}
            </button>
            @for (frame of a.frames; track $index; let j = $index) {
              <button
                class="diamond"
                [attr.aria-label]="'Keyframe ' + (j + 1)"
                [style.left.px]="num(frame[0]) * scale()"
                (pointerdown)="start($event, i, j)"
                (pointermove)="move($event)"
                (pointercancel)="cancel($event)"
                (pointerup)="end($event)"
                (click)="seek(num(frame[0]))"
              >
                ◆
              </button>
            }
          </div>
        }
        <i [style.left.px]="d.time() * scale()"></i>
      </div>
    </div>`,
  styles: `
    :host {
      display: block;
      padding: 8px;
      background: white;
      border-top: 1px solid #ddd;
    }
    .scroll {
      overflow: auto;
      max-height: 160px;
    }
    .ruler {
      position: relative;
      margin: 0 10px;
    }
    .ticks,
    .lane {
      position: relative;
      height: 28px;
      background: #f4f4f1;
      border-bottom: 1px solid #ddd;
    }
    .ticks {
      background-image: linear-gradient(to right, #bbb 1px, transparent 1px);
      height: 18px;
    }
    small,
    .diamond,
    i {
      position: absolute;
      top: 0;
    }
    .lane.keyed {
      height: 48px;
    }
    .diamond {
      top: 19px;
      transform: translateX(-50%);
      color: #ab4007;
      border: 0;
      background: transparent;
      touch-action: none;
      z-index: 2;
    }
    i {
      top: 22px;
      bottom: 0;
      border-left: 1px solid #f5621d;
      pointer-events: none;
    }
    .lane > button:first-child {
      position: sticky;
      left: 8px;
      margin-left: 12px;
      padding: 3px;
      background: transparent;
      border: 0;
    }
    .active {
      background: #ffeadf;
    }
    input {
      width: 100%;
      margin: 0;
      accent-color: #db500f;
    }
    output {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Timeline {
  d = inject(Draft);
  types = Object.keys(tracks);
  toggle = (v: boolean) => !v;
  scale = signal(60);
  animations = computed<any[]>(() => this.d.node()?.animations ?? []);
  duration = computed(() =>
    Math.max(
      10,
      Math.ceil(this.d.time() / 10) * 10,
      ...this.animations().map((a) => (a.frames ? Math.ceil(this.num(a.frames.at(-1)[0])) + 1 : 0)),
    ),
  );
  seconds = computed(() => Array.from({ length: Math.min(500, this.duration()) }, (_, i) => i));
  num(v: Scalar): number {
    return typeof v === 'number' ? v : (this.d.data() as any).parameters[v.param];
  }
  zoom(f: number) {
    this.scale.update((n) => Math.max(20, Math.min(300, n * f)));
  }
  seek(t: number) {
    this.d.playing.set(false);
    this.d.preview.set(true);
    this.d.time.set(t);
  }
  async add(type: string) {
    const list = [...this.animations(), { type, ...tracks[type] }];
    if (await this.d.set([...this.d.path(), 'animations'], list)) this.d.track.set(list.length - 1);
  }
  drag?: { index: number; x: number; time: number };
  start(e: PointerEvent, i: number, j: number) {
    this.d.track.set(i);
    const time = this.animations()[i].frames[j][0];
    if (!j || typeof time !== 'number' || this.d.locked()) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    this.drag = { index: j, x: e.clientX, time };
  }
  move(e: PointerEvent) {
    if (!this.drag) return;
    const { index, x, time } = this.drag,
      frames = this.animations()[this.d.track()].frames;
    const value = Math.min(
      frames[index + 1] ? this.num(frames[index + 1][0]) - 0.01 : Infinity,
      Math.max(this.num(frames[index - 1][0]) + 0.01, time + (e.clientX - x) / this.scale()),
    );
    (e.target as HTMLElement).style.left = value * this.scale() + 'px';
    return +value.toFixed(2);
  }
  cancel(e: PointerEvent) {
    if (this.drag) (e.target as HTMLElement).style.left = this.drag.time * this.scale() + 'px';
    this.drag = undefined;
  }
  end(e: PointerEvent) {
    const value = this.move(e);
    if (value === undefined) return;
    const path = [...this.d.path(), 'animations', this.d.track(), 'frames', this.drag!.index, 0];
    this.cancel(e);
    this.d.set(path, value);
  }
}
@Component({
  selector: 'track-fields',
  imports: [Inspector],
  template: ` @if (d.node()?.animations?.[d.track()]; as track) {
    <h3>Track {{ d.track() + 1 }} · {{ track.type }}</h3>
    <div class="row">
      <button (click)="shift(-1)">↑ Earlier</button><button (click)="shift(1)">↓ Later</button
      ><button (click)="shift(0)">Remove track</button>
    </div>
    <property-fields [path]="[...d.path(), 'animations', d.track()]" />
  }`,
})
export class TrackFields {
  d = inject(Draft);
  async shift(delta: number) {
    const i = this.d.track(),
      j = i + delta,
      tracks = [...this.d.node().animations];
    if (!tracks[j]) return;
    const [track] = tracks.splice(i, 1);
    if (delta) tracks.splice(j, 0, track);
    if (await this.d.set([...this.d.path(), 'animations'], tracks))
      this.d.track.set(Math.max(0, Math.min(j, tracks.length - 1)));
  }
}
