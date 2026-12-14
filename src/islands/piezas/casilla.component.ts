import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { tramos } from '@/lib/formato';
import { IconoComponent } from './icono.component';

/** Casilla grande. Su texto puede llevar enlaces, que abren en otra pestaña. */
@Component({
  selector: 'pse-casilla',
  imports: [ReactiveFormsModule, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <label class="casilla" [class.marcada]="marcada()" [class.con-error]="conError()">
      <input
        class="solo-lectores"
        type="checkbox"
        [formControl]="control()"
        [attr.aria-invalid]="conError() || null"
      />
      <span class="casilla-caja" aria-hidden="true">
        @if (marcada()) {
          <pse-icono nombre="visto" [tamano]="18" [grosor]="3" />
        }
      </span>
      <span>
        @for (tramo of partes(); track $index) {
          @if (tramo.enlace) {
            <a target="_blank" [href]="tramo.enlace">{{ tramo.texto }}</a>
          } @else {
            <span>{{ tramo.texto }}</span>
          }
        }
      </span>
    </label>
  `,
})
export class CasillaComponent {
  readonly control = input.required<FormControl<boolean>>();
  readonly marcada = input.required<boolean>();
  readonly texto = input.required<string>();
  readonly conError = input(false);
  readonly partes = computed(() => tramos(this.texto()));
}
