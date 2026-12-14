import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DECLARACIONES } from '@/lib/schemas/postulacion';
import { rellenar } from '@/lib/texto';
import { CasillaComponent } from '../piezas/casilla.component';
import { IconoComponent } from '../piezas/icono.component';
import { EstadoPostulacion } from './estado';

@Component({
  selector: 'pse-paso-declaraciones',
  imports: [CasillaComponent, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" tabindex="-1">{{ textos.titulo }}</h2>
      @if (faltan(); as texto) {
        <div class="aviso-error" role="alert">
          <pse-icono nombre="alerta" [tamano]="22" />
          <span
            ><b>{{ textos.faltanFuerte }}</b> {{ texto }}</span
          >
        </div>
      }
      <fieldset class="grupo">
        <legend class="solo-lectores">{{ textos.grupo }}</legend>
        <div class="casillas">
          @for (id of declaraciones; track id) {
            <pse-casilla
              [control]="estado.declaraciones.controls[id]"
              [marcada]="estado.valorDeclaraciones()[id]"
              [texto]="textos.textos[id]"
              [conError]="estado.error('declaraciones', id) !== null"
            />
          }
        </div>
      </fieldset>
    </div>
  `,
})
export class PasoDeclaracionesComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.declaraciones;
  readonly declaraciones = DECLARACIONES;

  readonly faltan = computed(() => {
    const cuantas = this.estado.declaracionesFaltantes();
    if (cuantas === 0 || !this.estado.intentado('declaraciones')) return null;
    return cuantas === 1 ? this.textos.faltaUna : rellenar(this.textos.faltan, { cuantas });
  });
}
