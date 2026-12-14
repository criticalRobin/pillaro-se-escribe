import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SEUDONIMO_MAX, TITULO_MAX } from '@/config/concurso';
import { CampoComponent } from '../piezas/campo.component';
import { IconoComponent } from '../piezas/icono.component';
import { ZonaArchivoComponent } from '../piezas/zona-archivo.component';
import { EstadoPostulacion } from './estado';

@Component({
  selector: 'pse-paso-obra',
  imports: [CampoComponent, IconoComponent, ZonaArchivoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" tabindex="-1">{{ textos.titulo }}</h2>
      <div class="campos">
        <pse-campo
          campo="titulo-obra"
          [etiqueta]="textos.nombre"
          [control]="campos.titulo"
          [contar]="true"
          [maximo]="tituloMax"
          [largo]="estado.valorObra().titulo.length"
          [error]="estado.mensaje('obra', 'titulo')"
          (salir)="estado.tocar('obra', 'titulo')"
        />
        <pse-campo
          campo="seudonimo"
          [etiqueta]="textos.seudonimo"
          [ayuda]="textos.seudonimoAyuda"
          [control]="campos.seudonimo"
          [maximo]="seudonimoMax"
          [error]="estado.mensaje('obra', 'seudonimo')"
          (salir)="estado.tocar('obra', 'seudonimo')"
        />
        <div class="aviso-papel recorte-formulario-aviso">
          <pse-icono nombre="pluma" [tamano]="26" [grosor]="1.75" />
          <span>{{ textos.aviso }}</span>
        </div>
        <pse-zona-archivo />
      </div>
    </div>
  `,
})
export class PasoObraComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.obra;
  readonly campos = this.estado.obra.controls;
  readonly tituloMax = TITULO_MAX;
  readonly seudonimoMax = SEUDONIMO_MAX;
}
