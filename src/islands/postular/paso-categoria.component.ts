import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { NombreIcono } from '@/components/ui/iconos';
import { CATEGORIAS, type IdCategoria } from '@/config/concurso';
import { rellenar } from '@/lib/texto';
import { IconoComponent } from '../piezas/icono.component';
import { EstadoPostulacion } from './estado';

@Component({
  selector: 'pse-paso-categoria',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" id="titulo-categoria" tabindex="-1">{{ textos.titulo }}</h2>
      <div class="opciones" role="radiogroup" aria-labelledby="titulo-categoria">
        @for (opcion of opciones; track opcion.id) {
          <label class="opcion" [class.elegida]="estado.categoria() === opcion.id">
            <input
              class="solo-lectores"
              type="radio"
              name="categoria"
              [value]="opcion.id"
              [checked]="estado.categoria() === opcion.id"
              (change)="estado.elegirCategoria(opcion.id)"
            />
            <span class="circulo-icono"
              ><pse-icono [nombre]="opcion.icono" [tamano]="28" [grosor]="1.75"
            /></span>
            <span class="opcion-texto">
              <span class="opcion-cabecera">
                <span class="opcion-nombre">{{ opcion.nombre }}</span>
                <span class="pildora">{{ opcion.publico }}</span>
              </span>
              <span class="opcion-detalle">{{ opcion.detalle }}</span>
            </span>
            <span class="opcion-punto" aria-hidden="true"></span>
            @if (estado.categoria() === opcion.id) {
              <span class="opcion-marca" aria-hidden="true"
                ><pse-icono nombre="visto" [tamano]="18" [grosor]="3"
              /></span>
            }
          </label>
        }
      </div>
      <p class="nota">
        <pse-icono nombre="informacion" [tamano]="22" /><span>{{ textos.nota }}</span>
      </p>
    </div>
  `,
})
export class PasoCategoriaComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.categoria;
  readonly opciones = (Object.keys(CATEGORIAS) as IdCategoria[]).map((id) => {
    const { nombre, publico, icono, edad, extension } = this.textos.opciones[id];
    const detalle = `${rellenar(edad, CATEGORIAS[id])} · ${rellenar(extension, CATEGORIAS[id])}`;
    return { id, nombre, publico, icono: icono as NombreIcono, detalle };
  });
}
