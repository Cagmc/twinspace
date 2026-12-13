import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';
import { catalog } from './catalog.generated';
@Component({
  imports: [RouterLink, Icon],
  styleUrl: './home.scss',
  template: ` <header>
      <div class="wrap">
        <strong><img src="mark.svg" width="32" height="32" alt="" />Twinspace</strong>
        <button (click)="help.showModal()"><ui-icon name="help" />How to explore</button>
      </div>
    </header>
    <main class="wrap">
      <h1>Digital twins</h1>
      <p>Choose a facility to explore in 3D.</p>
      <section>
        @for (card of cards; track card.id) {
          <a [routerLink]="['/', card.id]">
            <div class="preview">
              <img [src]="card.image" [alt]="card.title" />
            </div>
            <article>
              <small [class.green]="card.icon === 'leaf'"
                ><ui-icon [name]="card.icon" />{{ card.category }}</small
              >
              <h2>{{ card.title }}</h2>
              <p>{{ card.description }}</p>
              <div class="stats">
                <ui-icon name="layers" />{{ card.floors }}
                {{ card.floors === 1 ? 'floor' : 'floors' }} <i></i><ui-icon name="machine" />{{
                  card.count
                }}
                {{ card.count === 1 ? 'machine' : 'machines' }}
              </div>
              <span>Explore in 3D <ui-icon name="arrow" /></span></article
          ></a>
        }
      </section>
    </main>
    <dialog #help aria-label="How to explore">
      <button aria-label="Close" (click)="help.close()"><ui-icon name="close" /></button>
      <h2>How to explore</h2>
      <p>
        Open a facility and drag to rotate. Scroll or pinch to zoom. Right-drag or slide two fingers
        to pan.
      </p>
      <p>
        In a multi-storey facility, select a floor to see it on its own. Click or tap a machine to
        inspect its simulated readings.
      </p>
      <p>Use the reset button to return to the starting angle.</p>
    </dialog>`,
})
export class Home {
  cards = catalog;
}
