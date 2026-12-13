import { Component, signal, computed, inject, viewChild, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getJson, request } from './api';
import type { Card } from './descriptor';

import { Draft, blank, box, parts, at, put, type Path } from './draft';
import { Viewport } from './viewport';
import { Inspector } from './inspector';
import { Timeline, TrackFields } from './timeline';
import { createFacility } from './scene';
import { Twin } from './twin';
type Section = 'factories' | 'models';

@Component({
  providers: [Draft],
  imports: [RouterLink, Viewport, Inspector, Timeline, TrackFields, Twin],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './editor.html',
  styleUrl: './editor.scss',
  host: { '(window:keydown)': 'key($event)', '(window:beforeunload)': 'beforeUnload($event)' },
})
export class Editor {
  section = signal<Section>('factories');
  names = signal<string[]>([]);
  selected = signal<string | null>(null);
  name = signal('');
  d = inject(Draft);
  text = this.d.text;
  library = signal<string[]>([]);
  search = signal('');
  filtered = computed(() =>
    this.library().filter((n) => n.toLowerCase().includes(this.search().toLowerCase())),
  );
  viewport = viewChild(Viewport);
  preview = signal(false);
  facility = computed(() => {
    const c = this.d.current();
    return c ? createFacility(c.scene, c.library) : null;
  });
  compact = () => window.innerWidth <= 850;
  left = signal(!this.compact());
  right = signal(!this.compact());
  toggleLeft() {
    this.left.set(!this.left());
    if (this.compact()) this.right.set(false);
  }
  toggleRight() {
    this.right.set(!this.right());
    if (this.compact()) this.left.set(false);
  }
  json = signal(true);
  only = signal(false);
  machine = signal(false);
  kinds = Object.keys(parts);
  tree = computed(() => {
    const rows: { path: Path; label: string; depth: number; group: boolean }[] = [];
    const walk = (n: any, path: Path, depth: number) => {
      rows.push({
        path,
        label: n.name ?? n.model ?? n.type ?? n.title ?? 'Model',
        depth,
        group: n.type === 'group' || (!path.length && !this.d.factory),
      });
      for (const k of ['floors', 'children', 'objects', 'machines'])
        n[k]?.forEach((item: any, i: number) => walk(item, [...path, k, i], depth + 1));
    };
    if (this.d.data()) walk(this.d.data(), [], 0);
    return rows;
  });
  same(path: Path) {
    return JSON.stringify(this.d.path()) === JSON.stringify(path);
  }
  key(e: KeyboardEvent) {
    if (e.key === 'Escape') this.preview.set(false);
    if (this.preview()) return;
    if (
      !this.busy() &&
      this.selected() !== null &&
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === 'z'
    ) {
      e.preventDefault();
      this.d.undo(!e.shiftKey);
    }
  }
  drag(e: DragEvent, name: string) {
    e.dataTransfer?.setData('application/twinspace', name);
  }
  async loadNames() {
    try {
      this.library.set(await getJson<string[]>('/api/models'));
    } catch {
      if (!this.error()) this.error.set('Unable to load model library.');
    }
  }
  unique(prefix: string, used: string[]) {
    let i = 1;
    while (used.includes(prefix + i)) i++;
    return prefix + i;
  }
  addFloor() {
    const floors = this.d.current()!.scene.floors;
    const id = this.unique(
        'floor-',
        floors.map((f) => f.id),
      ),
      name = this.unique(
        'Floor ',
        floors.map((f) => f.name),
      );
    this.d.edit(
      (data) =>
        data.floors.push({
          id,
          name,
          elevation: floors.at(-1)!.elevation + 4,
          objects: [],
          machines: [],
        }),
      ['floors', floors.length],
    );
  }
  insert(name: string, position?: number[]) {
    if (this.d.locked() || !this.library().includes(name)) return;
    this.add({ model: name, position });
  }
  addPart(type: string) {
    this.add({ type, ...parts[type] });
  }
  add(node: any) {
    let path: Path;
    if (this.d.factory) {
      path = ['floors', this.d.floor(), this.machine() ? 'machines' : 'objects'];
      if (this.machine())
        Object.assign(node, {
          name: node.model.split('/').at(-1),
          id: this.machineId(),
          metrics: [],
        });
    } else
      path = [
        ...(this.d.node()?.children ? this.d.path() : this.d.path().slice(0, -2)),
        'children',
      ];
    const list = at(this.d.data(), path);
    this.d.edit((d) => at(d, path).push(node), [...path, list.length]);
  }
  machineId() {
    return this.unique(
      'machine-',
      this.d.current()!.scene.floors.flatMap((f) => f.machines.map((m) => m.id)),
    );
  }
  duplicate() {
    const path = this.d.path().slice(0, -1),
      node = structuredClone(this.d.node());
    if (node.metrics) node.id = this.machineId();
    this.d.edit((d) => at(d, path).push(node), [...path, at(this.d.data(), path).length]);
  }
  removeNode() {
    const path = this.d.path();
    if (this.d.node().machines && !confirm('Delete this floor and its contents?')) return;
    this.d.edit((d) => put(d, path, undefined), path.slice(0, -2));
  }
  moveTo(index: number) {
    const path = this.d.path(),
      dest = this.tree()[index].path;
    if (path.every((k, i) => dest[i] === k)) return;
    const key = this.d.factory ? path.at(-2)! : 'children';
    const next = [...dest, key, at(this.d.data(), dest)[key].length];
    const i = path.length - 1;
    if (path.slice(0, i).every((k, j) => dest[j] === k) && +dest[i] > +path[i])
      next[i] = +dest[i] - 1;
    if (JSON.stringify(dest) === JSON.stringify(path.slice(0, -2))) return;
    this.d.edit((data) => {
      const target = at(data, dest)[key];
      target.push(at(data, path));
      put(data, path, undefined);
    }, next);
  }
  capture(floor: boolean) {
    const view = this.viewport();
    if (view && !view.failure())
      this.d.set(floor ? ['floors', this.d.floor(), 'camera'] : ['camera'], view.capture());
  }
  openReference(name: string) {
    if (!this.canLeave()) return;
    this.setDocument(null);
    this.section.set('models');
    this.names.set(this.library());
    this.open(name);
  }

  busy = signal(false);
  error = signal('');
  message = signal('');
  private original = '';

  constructor() {
    this.run(() => this.refresh());
  }

  private async run(action: () => Promise<void>) {
    this.error.set('');
    this.message.set('');
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Unable to complete request.');
    } finally {
      this.busy.set(false);
    }
  }

  private async refresh() {
    this.names.set(
      this.section() === 'factories'
        ? (await getJson<Card[]>('/api/factories')).map((card) => card.id)
        : await getJson<string[]>('/api/models'),
    );
  }

  private setDocument(selected: string | null, text = '') {
    this.selected.set(selected);
    this.name.set(selected ?? '');
    this.search.set('');
    this.d.reset(text, this.section() === 'factories', selected ?? '');
    if (selected !== null) {
      if (this.d.factory) {
        this.library.set([]);
        this.loadNames();
      } else this.library.set(this.names());
    }
    this.original = text;
    this.error.set('');
    this.message.set('');
  }

  dirty() {
    return this.text() !== this.original || (this.selected() === '' && !!this.name());
  }

  beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty()) event.preventDefault();
  }

  canLeave() {
    return !this.dirty() || window.confirm('Discard unsaved changes?');
  }

  switchTo(section: Section) {
    if (!this.canLeave()) return;
    this.setDocument(null);
    this.section.set(section);
    this.names.set([]);
    this.run(() => this.refresh());
  }

  create() {
    if (!this.canLeave()) return;
    const template = this.section() === 'factories' ? blank : { version: 1, children: [box] };
    this.setDocument('', JSON.stringify(template, null, 2));
  }

  open(name: string) {
    if (!this.canLeave()) return;
    this.run(async () => {
      const response = await request('/api/' + this.section() + '/' + name);
      this.setDocument(name, (await response.text()).trim());
    });
  }

  cancel() {
    if (this.canLeave()) this.setDocument(null);
  }

  format() {
    this.message.set('');
    this.error.set('');
    try {
      this.d.type(JSON.stringify(JSON.parse(this.text()), null, 2));
    } catch (error) {
      this.error.set(String(error));
    }
  }

  save() {
    this.run(async () => {
      const data = JSON.parse(this.text());
      const isFactory = this.section() === 'factories';
      const name = this.selected() || (isFactory ? data?.id : this.name());
      const pattern = isFactory ? /^[a-z0-9][a-z0-9_-]*$/ : /^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*$/;
      if (typeof name !== 'string' || !pattern.test(name))
        throw Error(
          isFactory
            ? 'Enter a valid factory id in the JSON.'
            : 'Enter a model name such as equipment/motor.',
        );
      if (
        !this.selected() &&
        this.names().some((item) => item.toLowerCase() === name.toLowerCase())
      )
        throw Error('This name is already in use. Select the existing descriptor to edit it.');
      if (data?.version === undefined) throw Error('Missing version.');
      if (isFactory && name !== data.id) throw Error('Factory ID must match its filename.');
      if (!isFactory) this.d.name = name;
      this.d.refreshReferences();
      if (!(await this.d.parse(this.text()))) throw Error(this.d.error());
      const body = this.text();
      await request('/api/' + this.section() + '/' + name, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      this.d.name = name;
      this.selected.set(name);
      this.original = body;
      this.name.set(name);
      this.message.set('Saved ' + name + '.');
      await this.refresh();
      if (!isFactory) this.library.set(this.names());
    });
  }

  remove() {
    const name = this.selected();
    if (
      !name ||
      !window.confirm('Delete ' + name + ' and discard any changes? References will remain.')
    )
      return;
    this.run(async () => {
      await request('/api/' + this.section() + '/' + name, { method: 'DELETE' });
      this.setDocument(null);
      this.message.set('Deleted ' + name + '.');
      await this.refresh();
    });
  }
}
