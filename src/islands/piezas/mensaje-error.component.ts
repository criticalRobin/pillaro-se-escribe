import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconoComponent } from './icono.component';

@Component({
  selector: 'pse-mensaje-error',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <p class="error" [id]="para() + '-error'">
      <pse-icono nombre="alerta" />
      <span>{{ texto() }}</span>
    </p>
  `,
})
export class MensajeErrorComponent {
  /** Identificador del campo. El mensaje queda como `<campo>-error`. */
  readonly para = input.required<string>();
  readonly texto = input.required<string>();
}
