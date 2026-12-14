import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CATEGORIAS } from '@/config/concurso';

@Component({
  selector: 'pse-formulario',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="x">{{ titulo() }} {{ claves.length }}</p>
    @if (n() > 1) {
      <b>grande</b>
    }
    <button type="button" (click)="n.set(n() + 1)">n={{ n() }} doble={{ doble() }}</button>
  `,
  styles: `
    .x {
      color: var(--color-vino);
    }
  `,
})
export class FormularioComponent {
  readonly titulo = input.required<string>();
  readonly n = signal(0);
  readonly doble = computed(() => this.n() * 2);
  readonly claves = Object.keys(CATEGORIAS);
}
