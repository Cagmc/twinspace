import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Facility, View } from './facility';

export function showFloor(levels: T.Group[], floors: View[], view: View) {
  levels.forEach((level, i) => (level.visible = view === 'All floors' || floors[i + 1] === view));
}
export function createViewer(
  canvas: HTMLCanvasElement,
  facility: Facility,
  select: (id: string | null) => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.1, 180);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 3;
  controls.maxDistance = 100;
  const room = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.04);
  room.dispose();
  generator.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.52;
  const sun = new T.DirectionalLight(0xfff3e2, 1.65);
  sun.position.set(-7, 17, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 0.1,
    far: 45,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.0002;
  const base = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ opacity: 0.16 }));
  base.rotation.x = -Math.PI / 2;
  base.receiveShadow = true;
  scene.add(sun, base, new T.HemisphereLight(0xfffaff, 0xe3dece, 0.66));
  const { levels, targets, animate, materials } = facility.build(scene);
  let view: View = 'All floors',
    selected: string | null = null,
    hover: string | null = null;
  const highlights = new Map<T.Material, T.MeshStandardMaterial>();
  function paint() {
    for (const [id, g] of targets)
      g.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return;
        const original = (obj.userData['original'] ??= obj.material);
        if (id !== hover && id !== selected) {
          obj.material = original;
          return;
        }
        if (!highlights.has(original)) {
          const m = original.clone();
          m.emissive.set(0xff630d);
          m.emissiveIntensity = 0.46;
          highlights.set(original, m);
        }
        obj.material = highlights.get(original);
      });
  }
  function choose(id: string | null) {
    selected = id;
    paint();
    select(id);
  }
  function frame(next = view) {
    view = next;
    hover = null;
    choose(null);
    showFloor(levels, facility.floors, view);
    base.position.y =
      Math.min(...levels.filter((level) => level.visible).map((level) => level.position.y)) - 0.45;
    renderer.shadowMap.needsUpdate = true;
    const pose = facility.camera(view);
    controls.target.fromArray(pose.target);
    const distance = Math.max(pose.distance, pose.width / camera.aspect);
    controls.maxDistance = Math.max(100, distance * 1.6);
    camera.far = Math.max(180, controls.maxDistance * 2);
    camera.updateProjectionMatrix();
    camera.position.fromArray(pose.direction).setLength(distance).add(controls.target);
    controls.update();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frame();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      camera,
    );
    const candidates = levels.filter((level) => level.visible);
    let obj: T.Object3D | undefined = ray.intersectObjects(candidates, true)[0]?.object;
    while (obj && !obj.userData['id']) obj = obj.parent ?? undefined;
    const id: string | undefined = obj?.userData['id'];
    return id ?? null;
  }
  const events = new AbortController(),
    opts = { signal: events.signal };
  let start: PointerEvent | null = null;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      start = e.isPrimary && e.button === 0 ? e : null;
    },
    opts,
  );
  function highlight(id: string | null) {
    if (hover !== id) {
      hover = id;
      paint();
    }
    canvas.style.cursor = id ? 'pointer' : 'grab';
  }
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (start && Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) > 5)
        start = null;
      highlight(e.buttons || e.pointerType === 'touch' ? null : hit(e));
    },
    opts,
  );
  canvas.addEventListener('pointerleave', () => highlight(null), opts);
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (start?.pointerId === e.pointerId) choose(hit(e));
      start = null;
    },
    opts,
  );
  let last = -100,
    startTime: number | undefined;
  renderer.setAnimationLoop((time) => {
    if (time - last < 32) return;
    last = time;
    startTime ??= time;
    animate(time - startTime);
    for (const [source, highlight] of highlights) {
      if (source instanceof T.MeshStandardMaterial) {
        highlight.opacity = source.opacity;
        highlight.roughness = source.roughness;
        highlight.metalness = source.metalness;
      }
    }
    renderer.render(scene, camera);
  });
  return {
    frame,
    choose,
    zoom(factor: number) {
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      events.abort();
      observer.disconnect();
      controls.dispose();
      selected = hover = null;
      paint();
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Points && o.material instanceof T.PointsMaterial)
          o.material.map?.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          if (!materials.has(o.material)) o.material.dispose();
        }
      });
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      highlights.forEach((m) => m.dispose());
      sun.shadow.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
