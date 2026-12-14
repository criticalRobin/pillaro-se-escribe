import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CATEGORIAS, ESCALA_MEDIDOR, type IdCategoria } from '@/config/concurso';
import { numero } from '@/lib/formato';
import { rellenar } from '@/lib/texto';
import type { Extension } from '@/lib/validation/extension';
import { EstadoPostulacion } from '../postular/estado';
import { IconoComponent } from './icono.component';

/** Palabras de la obra frente al rango de su categoría. */
@Component({
  selector: 'pse-medidor',
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div
      class="medidor"
      role="group"
      [attr.aria-label]="textos.medidor"
      [class.con-aviso]="tono() === 'aviso'"
      [class.con-exceso]="tono() === 'error'"
    >
      <p class="medidor-titulo">{{ textos.extension }}</p>
      <p class="medidor-palabras">
        {{ cuantas() }} <small>{{ textos.palabras }}</small>
      </p>
      <div class="medidor-barra" aria-hidden="true">
        <div
          class="medidor-rango"
          [style.left.%]="desde()"
          [style.width.%]="hasta() - desde()"
        ></div>
        <div class="medidor-relleno" [style.width.%]="llevas()"></div>
        <div class="medidor-marca" [style.left.%]="llevas()"></div>
      </div>
      <div class="medidor-numeros" aria-hidden="true">
        <span [style.left.%]="2">0</span>
        @if (limites().palabrasMin; as minimo) {
          <span [style.left.%]="desde()">{{ minimo }}</span>
        }
        <span [style.left.%]="hasta()">{{ limites().palabrasMax }}</span>
      </div>
      <p class="medidor-limite">{{ rango() }}</p>
      <div class="sin-caja" role="status">
        <p
          class="medidor-mensaje"
          [class.de-aviso]="tono() === 'aviso'"
          [class.de-error]="tono() === 'error'"
        >
          <pse-icono [nombre]="icono()" [tamano]="22" />
          <span>{{ mensaje() }}</span>
        </p>
        @if (extension().excedePaginas) {
          <p class="medidor-mensaje de-error">
            <pse-icono nombre="rechazado" [tamano]="22" />
            <span>{{ mensajePaginas() }}</span>
          </p>
        }
      </div>
    </div>
  `,
})
export class MedidorComponent {
  readonly categoria = input.required<IdCategoria>();
  readonly palabras = input.required<number>();
  readonly paginas = input.required<number>();
  readonly extension = input.required<Extension>();

  private readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.obra;

  readonly limites = computed(() => CATEGORIAS[this.categoria()]);
  readonly cuantas = computed(() => numero(this.palabras()));

  private readonly enEscala = (palabras: number): number =>
    Math.min(100, (palabras / ESCALA_MEDIDOR[this.categoria()]) * 100);
  readonly desde = computed(() => this.enEscala(this.limites().palabrasMin ?? 0));
  readonly hasta = computed(() => this.enEscala(this.limites().palabrasMax));
  readonly llevas = computed(() => this.enEscala(this.palabras()));

  readonly rango = computed(() =>
    rellenar(this.estado.textos.categoria.opciones[this.categoria()].rango, this.limites()),
  );

  readonly tono = computed(() => {
    const { estado } = this.extension();
    if (estado === 'dentro') return 'bien';
    return estado === 'excede' ? 'error' : 'aviso';
  });

  readonly icono = computed(() => {
    const tono = this.tono();
    if (tono === 'bien') return 'correcto';
    return tono === 'error' ? 'rechazado' : 'alerta';
  });

  readonly mensaje = computed(() => {
    const { estado, excedePaginas } = this.extension();
    const { palabrasMin, palabrasMax } = this.limites();
    const datos = {
      palabras: this.cuantas(),
      minimo: palabrasMin,
      maximo: numero(palabrasMax),
    };
    if (estado === 'dentro') {
      return excedePaginas ? rellenar(this.textos.dentroCorto, datos) : this.textos.dentro;
    }
    return rellenar(this.textos[estado === 'ilegible' ? 'excede' : estado], datos);
  });

  readonly mensajePaginas = computed(() =>
    rellenar(this.textos.excedePaginas, {
      paginas: this.paginas(),
      maximo: this.limites().paginasMax,
    }),
  );
}
