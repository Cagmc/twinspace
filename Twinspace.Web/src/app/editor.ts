import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getJson, request } from './api';
import type { Card, Descriptor, Model } from './descriptor';

const factory: Descriptor = {
  version: 1,
  id: 'new-factory',
  title: 'New factory',
  category: 'Production',
  description: 'A new factory.',
  camera: { target: [0, 0, 0], direction: [1, 1, 1], distance: 8, width: 10 },
  floors: [{ id: 'ground', name: 'Ground', elevation: 0, objects: [], machines: [] }],
};
const model: Model = { version: 1, children: [{ type: 'box', size: [1, 1, 1] }] };
type Section = 'factories' | 'models';

@Component({
  imports: [RouterLink],
  templateUrl: './editor.html',
  styleUrl: './editor.scss',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class Editor {
  section = signal<Section>('factories');
  names = signal<string[]>([]);
  selected = signal<string | null>(null);
  name = signal('');
  text = signal('');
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
    this.text.set(text);
    this.original = text;
    this.error.set('');
    this.message.set('');
  }

  private dirty() {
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
    const template = this.section() === 'factories' ? factory : model;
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
      this.text.set(JSON.stringify(JSON.parse(this.text()), null, 2));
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
      await request('/api/' + this.section() + '/' + name, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: this.text(),
      });
      this.setDocument(name, this.text());
      this.message.set('Saved ' + name + '.');
      await this.refresh();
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
