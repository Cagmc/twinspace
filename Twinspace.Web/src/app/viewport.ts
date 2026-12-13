import {
  Component,
  ElementRef,
  viewChild,
  signal,
  inject,
  effect,
  untracked,
  DestroyRef,
  output,
} from '@angular/core';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { Draft, at, type Path, type Scalar } from './draft';
import { build } from './scene';
import type { CameraPose } from './descriptor';

type Mode = 'translate' | 'rotate' | 'scale';
const round = (v: number) => +v.toFixed(5);
function dispose(root: T.Object3D) {
  const materials = new Set<T.Material>();
  root.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose();
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) materials.add(m);
    }
  });
  materials.forEach((m) => {
    if ('map' in m && m.map instanceof T.Texture) m.map.dispose();
    m.dispose();
  });
  root.clear();
}
@Component({
  selector: 'scene-viewport',
  template: `
    <div class="row">
      @for (m of modes; track m) {
        <button [attr.aria-pressed]="mode() === m" (click)="tool(m)">
          {{ m === 'translate' ? 'Move' : m === 'rotate' ? 'Rotate' : 'Scale' }}
        </button>
      }
      <button [attr.aria-pressed]="snap()" (click)="snap.set(!snap())">Snap</button>
      <button (click)="focus(true)">Focus</button>
      @for (view of ['Perspective', 'Top', 'Front', 'Side']; track view) {
        <button (click)="focus(false, view)">{{ view }}</button>
      }
      @for (key of pointTools(); track key) {
        <button [attr.aria-pressed]="pointKey() === key" (click)="pointMode(key)">
          {{ key === 'points' ? 'Path' : key === 'profile' ? 'Outline' : 'Vertices' }}
        </button>
      }
      @if (pointKey(); as key) {
        <button [attr.aria-pressed]="draw()" (click)="draw.set(!draw())">Add points</button>
        @if (key !== 'vertices') {
          <button (click)="begin()">Redraw</button>
        }
        @if (sketch()) {
          <button (click)="finish()">Finish</button><button (click)="reset()">Cancel</button>
        }
      }
    </div>
    <canvas
      #canvas
      aria-label="3D editor"
      (dragover)="$event.preventDefault()"
      (drop)="drop($event)"
    ></canvas>
    @if (failure()) {
      <p role="alert">{{ failure() }}</p>
    } @else {
      <small>{{
        d.preview()
          ? 'Animation preview · Select Edit pose to transform'
          : draw()
            ? 'Click the work plane to add points'
            : pointKey()
              ? 'Pick a point and drag its axes'
              : 'Drag to orbit · Right-drag to pan · Wheel to zoom'
      }}</small>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-height: 0;
      flex-direction: column;
      background: radial-gradient(#fffefa, #e4e6e3);
      position: relative;
    }
    canvas {
      width: 100%;
      min-height: 0;
      flex: 1;
      display: block;
      touch-action: none;
    }
    .row {
      padding: 8px;
      background: #ffffffce;
    }
    small,
    p {
      position: absolute;
      bottom: 8px;
      left: 10px;
      background: #fffd;
      padding: 5px;
      border-radius: 4px;
      pointer-events: none;
    }
  `,
})
export class Viewport {
  d = inject(Draft);
  placed = output<{ name: string; position: number[] }>();
  canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  failure = signal('');
  modes: Mode[] = ['translate', 'rotate', 'scale'];
  mode = signal<Mode>('translate');
  snap = signal(false);
  pointKey = signal('');
  draw = signal(false);
  sketch = signal<number[][] | null>(null);
  private renderer?: T.WebGLRenderer;
  private scene = new T.Scene();
  private world = new T.Scene();
  private overlay = new T.Group();
  private grid = new T.GridHelper(100, 100, 0x939e9e, 0xd4d8d5);
  private camera: T.PerspectiveCamera | T.OrthographicCamera = new T.PerspectiveCamera(
    33,
    1,
    0.01,
    2000,
  );
  private orbit!: OrbitControls;
  private gizmo!: TransformControls;
  private model?: ReturnType<typeof build>;
  private selected?: T.Object3D;
  private space = new T.Matrix4();
  private markers: T.Mesh[] = [];
  private index = -1;
  private aspect = 1;
  private span = 10;
  private ray = new T.Raycaster();
  private start?: [number, number];
  private dragging = false;
  private frame = 0;
  private last = 0;
  private framedFloor = -1;
  constructor() {
    const destroy = inject(DestroyRef);
    effect(() => {
      const canvas = this.canvas()?.nativeElement;
      if (!canvas || this.renderer) return;
      if (typeof WebGL2RenderingContext === 'undefined') {
        this.failure.set('WebGL 2 is unavailable. You can still edit the properties and JSON.');
        return;
      }
      try {
        const renderer = (this.renderer = new T.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
        }));
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        this.orbit = new OrbitControls(this.camera, canvas);
        this.gizmo = new TransformControls(this.camera, canvas);
        this.gizmo.setSize(0.75);
        this.gizmo.addEventListener('dragging-changed', (e) => {
          this.orbit.enabled = !e.value;
          if (e.value) this.dragging = true;
        });
        this.gizmo.addEventListener('mouseUp', () => this.commit());
        const sun = new T.DirectionalLight(0xfff5e4, 2.4);
        sun.position.set(6, 10, 7);
        this.grid.material.transparent = true;
        this.grid.material.opacity = 0.42;
        this.scene.add(
          this.grid,
          this.world,
          this.overlay,
          this.gizmo.getHelper(),
          sun,
          new T.HemisphereLight(0xffffff, 0xddddff, 1.8),
        );
        const observer = new ResizeObserver(() => this.resize());
        observer.observe(canvas);
        const abort = new AbortController();
        canvas.addEventListener(
          'pointerdown',
          (e) => {
            this.start = [e.clientX, e.clientY];
            this.dragging = this.gizmo.dragging;
          },
          { signal: abort.signal },
        );
        canvas.addEventListener('pointerup', (e) => this.click(e), { signal: abort.signal });
        this.resize();
        this.frame = requestAnimationFrame(this.render);
        destroy.onDestroy(() => {
          cancelAnimationFrame(this.frame);
          observer.disconnect();
          abort.abort();
          this.gizmo.dispose();
          this.orbit.dispose();
          dispose(this.world);
          dispose(this.overlay);
          this.grid.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
        });
      } catch {
        this.failure.set('WebGL 2 is unavailable. You can still edit the properties and JSON.');
      }
    });
    effect(() => {
      const doc = this.d.current(),
        preview = this.d.preview(),
        floor = this.d.floor();
      if (!this.canvas() || !this.renderer || !doc) return;
      untracked(() => {
        this.gizmo.detach();
        dispose(this.world);
        this.model = build(this.world, doc.scene, doc.library, {
          editing: true,
          rest: !preview,
          modelRoot: !this.d.factory,
        });
        this.model.levels.forEach((l, i) => (l.visible = i === floor));
        const elevation = doc.scene.floors[floor]?.elevation ?? 0;
        if (this.framedFloor !== floor || this.grid.position.y !== elevation) {
          this.grid.position.y = elevation;
          this.focus();
          this.framedFloor = floor;
        }
      });
    });
    effect(() => {
      this.d.path();
      this.d.track();
      this.reset();
    });
    effect(() => {
      const key = this.pointKey();
      if (key && (!this.pointTools().includes(key) || this.d.preview() || this.d.invalid()))
        this.reset();
    });
    effect(() => {
      this.canvas();
      this.d.current();
      this.d.preview();
      this.d.path();
      this.d.track();
      this.d.locked();
      this.pointKey();
      this.sketch();
      this.mode();
      this.snap();
      this.draw();
      if (this.renderer) untracked(() => this.decorate());
    });
  }
  private render = (ms: number) => {
    if (this.d.playing()) this.d.time.update((t) => t + Math.min(0.1, (ms - this.last) / 1000));
    this.last = ms;
    if (this.d.preview()) this.model?.animate(this.d.time() * 1000);
    this.renderer!.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.renderer!.domElement;
    if (!w || !h) return;
    this.aspect = w / h;
    this.renderer!.setSize(w, h, false);
    if (this.camera instanceof T.PerspectiveCamera) this.camera.aspect = this.aspect;
    else
      Object.assign(this.camera, {
        left: -this.span * this.aspect,
        right: this.span * this.aspect,
        top: this.span,
        bottom: -this.span,
      });
    this.camera.updateProjectionMatrix();
  }
  focus(selection = false, view = 'Perspective') {
    if (!this.renderer) return;
    const root = (selection && this.selected) || this.model?.levels[this.d.floor()] || this.world;
    const bounds = new T.Box3().setFromObject(root);
    const center = bounds.isEmpty()
      ? new T.Vector3(0, this.grid.position.y, 0)
      : bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3()).length() || 5;
    this.span = (0.65 * size) / Math.min(1, this.aspect);
    const direction = selection
      ? this.camera.position.clone().sub(this.orbit.target)
      : new T.Vector3(
          ...(view === 'Top'
            ? [0, 1, 0.00001]
            : view === 'Front'
              ? [0, 0, 1]
              : view === 'Side'
                ? [1, 0, 0]
                : [1, 0.8, 1]),
        );
    this.camera =
      view === 'Perspective'
        ? new T.PerspectiveCamera(33, this.aspect, 0.01, 5000)
        : new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5000);
    this.camera.position.copy(center).add(direction.setLength(this.span * 3));
    this.orbit.dispose();
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.target.copy(center);
    this.orbit.update();
    this.gizmo.camera = this.camera;
    this.resize();
  }
  capture(): CameraPose {
    const dir = this.camera.position.clone().sub(this.orbit.target);
    const distance =
      this.camera instanceof T.OrthographicCamera
        ? (this.span * 3) / this.camera.zoom
        : dir.length();
    return {
      target: this.orbit.target.toArray(),
      direction: dir.normalize().toArray(),
      distance,
      width: distance * Math.min(1, this.aspect),
    };
  }
  tool(mode: Mode) {
    this.d.stop();
    this.reset();
    this.mode.set(mode);
  }
  reset() {
    this.index = -1;
    this.pointKey.set('');
    this.sketch.set(null);
    this.draw.set(false);
  }
  pointMode(key: string) {
    this.d.stop();
    const old = this.pointKey();
    this.reset();
    if (old !== key) this.pointKey.set(key);
  }
  pointTools() {
    const n = this.d.node(),
      tools: string[] = [];
    if (n?.animations?.[this.d.track()]?.type === 'path') tools.push('points');
    if (n?.profile) tools.push('profile');
    if (n?.vertices) tools.push('vertices');
    return tools;
  }
  private pointPath(): Path {
    return this.pointKey() === 'points'
      ? [...this.d.path(), 'animations', this.d.track(), 'points']
      : [...this.d.path(), this.pointKey()];
  }
  begin() {
    this.index = -1;
    this.sketch.set([]);
    this.draw.set(true);
  }
  async finish() {
    if (await this.d.set(this.pointPath(), this.sketch())) {
      this.sketch.set(null);
      this.draw.set(false);
    }
  }
  private num = (v: Scalar): number =>
    typeof v === 'number' ? v : (this.d.data() as any).parameters[v.param];
  private decorate() {
    this.gizmo.detach();
    dispose(this.overlay);
    this.markers = [];
    const o = (this.selected = this.model?.handles.get(JSON.stringify(this.d.path())));
    if (!o || this.d.preview() || this.d.locked()) return;
    o.updateWorldMatrix(true, true);
    this.gizmo.setTranslationSnap(this.snap() ? 0.1 : null);
    this.gizmo.setRotationSnap(this.snap() ? Math.PI / 12 : null);
    this.gizmo.setScaleSnap(this.snap() ? 0.1 : null);
    this.gizmo.setMode(this.pointKey() ? 'translate' : this.mode());
    if (!this.pointKey()) {
      if (!this.d.path().length) return;
      const box = new T.BoxHelper(o, 0xf5621d);
      this.overlay.add(box);
      this.gizmo.attach(o);
      return;
    }
    this.space.copy(o.matrixWorld);
    if (this.pointKey() === 'points')
      this.space.copy(o.parent!.matrixWorld).multiply(new T.Matrix4().makeTranslation(o.position));
    const data: Scalar[][] = this.sketch() ?? at(this.d.data(), this.pointPath());
    const coords = data.map((p) => new T.Vector3(...p.map(this.num)).applyMatrix4(this.space));
    if (this.pointKey() !== 'vertices') {
      const line = new T.BufferGeometry().setFromPoints(coords);
      const mat = new T.LineBasicMaterial({ color: 0xf5621d, depthTest: false });
      this.overlay.add(
        this.pointKey() === 'profile' ? new T.LineLoop(line, mat) : new T.Line(line, mat),
      );
    }
    coords.forEach((p, i) => {
      const marker = new T.Mesh(
        new T.SphereGeometry(Math.max(0.01, this.span * 0.018)),
        new T.MeshBasicMaterial({
          color: i === this.index ? 0x197e90 : 0xf5621d,
          depthTest: false,
        }),
      );
      marker.renderOrder = 5;
      marker.position.copy(p);
      this.overlay.add(marker);
      this.markers.push(marker);
    });
    if (!this.draw() && this.markers[this.index]) this.gizmo.attach(this.markers[this.index]);
  }
  private async commit() {
    const o = this.gizmo.object;
    if (!o || this.d.locked()) return;
    const point = !!this.pointKey();
    const key =
      this.mode() === 'translate' ? 'position' : this.mode() === 'rotate' ? 'rotation' : 'scale';
    const path = point ? [...this.pointPath(), this.index] : [...this.d.path(), key];
    const old: Scalar[] = at(this.d.data(), path) ?? [];
    const v = point
      ? o.position.clone().applyMatrix4(this.space.clone().invert()).toArray().slice(0, old.length)
      : key === 'position'
        ? o.position
            .clone()
            .sub(new T.Vector3(...o.userData['offset']))
            .toArray()
        : key === 'rotation'
          ? [o.rotation.x, o.rotation.y, o.rotation.z].map(T.MathUtils.radToDeg)
          : o.scale.toArray();
    const value = v.map((n, i) => (typeof old[i] === 'object' ? old[i] : round(n)));
    if (old.some((x, i) => typeof x === 'object' && Math.abs(this.num(x) - v[i]) > 0.00001)) {
      this.d.error.set('Edit the bound parameter or unbind it before dragging this axis.');
      this.d.current.update((c) => c && { ...c });
      return;
    }
    if (!(await this.d.set(path, value))) this.d.current.update((c) => c && { ...c });
  }
  private pointer(e: MouseEvent) {
    const r = this.renderer!.domElement.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      this.camera,
    );
  }
  private click(e: PointerEvent) {
    if (
      !this.start ||
      e.button !== 0 ||
      this.dragging ||
      this.d.locked() ||
      Math.hypot(e.clientX - this.start[0], e.clientY - this.start[1]) > 4
    )
      return;
    this.pointer(e);
    if (this.pointKey() && !this.d.preview()) {
      if (this.draw()) {
        const ray = this.ray.ray.clone().applyMatrix4(this.space.clone().invert());
        const normal =
          this.pointKey() === 'profile' || Math.abs(ray.direction.z) > 0.1
            ? new T.Vector3(0, 0, 1)
            : Math.abs(ray.direction.y) > 0.1
              ? new T.Vector3(0, 1, 0)
              : new T.Vector3(1, 0, 0);
        const pos = ray.intersectPlane(new T.Plane(normal), new T.Vector3());
        if (!pos) return;
        const p = pos
          .toArray()
          .slice(0, this.pointKey() === 'profile' ? 2 : 3)
          .map((n) => (this.snap() ? round(Math.round(n * 10) / 10) : round(n)));
        if (this.sketch()) this.sketch.update((s) => [...s!, p]);
        else this.d.set(this.pointPath(), [...at(this.d.data(), this.pointPath()), p]);
        return;
      }
      const hit = this.ray.intersectObjects(this.markers)[0];
      this.index = hit ? this.markers.indexOf(hit.object as T.Mesh) : -1;
      this.decorate();
      return;
    }
    const level = this.model?.levels[this.d.floor()];
    if (!level) return;
    let object: T.Object3D | null = this.ray.intersectObject(level)[0]?.object;
    while (object && !object.userData['path']) object = object.parent;
    this.d.select(object?.userData['path'] ?? (this.d.factory ? ['floors', this.d.floor()] : []));
  }
  drop(e: DragEvent) {
    e.preventDefault();
    const name = e.dataTransfer?.getData('application/twinspace');
    if (!this.renderer || !name) return;
    this.pointer(e);
    const pos = this.ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -this.grid.position.y),
      new T.Vector3(),
    );
    if (pos)
      this.placed.emit({
        name,
        position: [pos.x, 0, pos.z].map((n) =>
          this.snap() ? round(Math.round(n * 10) / 10) : round(n),
        ),
      });
  }
}
