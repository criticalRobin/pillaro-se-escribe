import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import {
  CATEGORIAS,
  CIERRE_POSTULACIONES,
  INICIO_GALA,
  REINTENTOS_SUBIDA,
} from '@/config/concurso';
import { faseConcurso } from '@/lib/fechas/contador';
import { fechaLarga } from '@/lib/fechas/formato';
import { rellenar } from '@/lib/texto';
import { IconoComponent, PlumaComponent } from '../piezas/icono.component';
import { EstadoPostulacion, type IdPaso, type TextosPostular } from './estado';
import { ExitoComponent } from './exito.component';
import { PasoCategoriaComponent } from './paso-categoria.component';
import { PasoDatosComponent } from './paso-datos.component';
import { PasoDeclaracionesComponent } from './paso-declaraciones.component';
import { PasoObraComponent } from './paso-obra.component';
import { PasoRepresentanteComponent } from './paso-representante.component';
import { PasoRevisionComponent } from './paso-revision.component';

/** Borde rasgado de la columna lateral en cada paso. */
const RECORTES: Record<IdPaso, string> = {
  categoria: 'categoria',
  datos: 'datos',
  representante: 'datos',
  obra: 'obra',
  declaraciones: 'obra',
  revision: 'revision',
};

@Component({
  selector: 'pse-formulario',
  imports: [
    ExitoComponent,
    IconoComponent,
    PasoCategoriaComponent,
    PasoDatosComponent,
    PasoDeclaracionesComponent,
    PasoObraComponent,
    PasoRepresentanteComponent,
    PasoRevisionComponent,
    PlumaComponent,
  ],
  providers: [EstadoPostulacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sin-caja',
    '(window:popstate)': 'estado.volverDelHistorial($event.state)',
    '(window:beforeunload)': 'avisarSiSube($event)',
  },
  template: `
    @if (exito(); as resultado) {
      <pse-exito [resultado]="resultado" />
    } @else {
      <div class="ancho">
        <div class="portada">
          <h1 class="portada-titulo recorte-formulario-titulo">
            {{ textos().portada.titulo }}<pse-pluma />
          </h1>
          @if (!cerrada()) {
            <p class="portada-bajada">{{ textos().portada.bajada }}</p>
          }
        </div>

        @if (cerrada()) {
          <section class="alerta alerta-cierre">
            <p class="alerta-texto">
              <pse-icono nombre="alerta" [tamano]="26" /><span>{{ textoCierre() }}</span>
            </p>
            <a class="boton boton-primario" href="/">{{ textos().encabezado.inicio }}</a>
          </section>
        } @else {
          <div role="group" [attr.aria-label]="textos().progreso.nombre">
            <ol
              class="progreso"
              [style.--pasos]="estado.pasos().length"
              [style.--avance]="estado.indice()"
            >
              @for (paso of estado.pasos(); track paso; let i = $index) {
                <li
                  class="progreso-paso"
                  [class.hecho]="i < estado.indice()"
                  [class.actual]="i === estado.indice()"
                  [attr.aria-current]="i === estado.indice() ? 'step' : null"
                >
                  <span class="progreso-numero" aria-hidden="true">
                    @if (i < estado.indice()) {
                      <pse-icono nombre="visto" [tamano]="20" [grosor]="3" />
                    } @else {
                      {{ i + 1 }}
                    }
                  </span>
                  <span class="progreso-nombre">
                    {{ i + 1 }} · {{ textos().progreso.pasos[paso] }}
                    <span class="solo-lectores">{{ situacion(i) }}</span>
                  </span>
                </li>
              }
            </ol>
            <div class="progreso-movil">
              <p aria-live="polite">
                {{ pasoDe() }} · <b>{{ textos().progreso.pasos[estado.paso()] }}</b>
              </p>
              <div class="segmentos" aria-hidden="true">
                @for (paso of estado.pasos(); track paso; let i = $index) {
                  <span [class.lleno]="i <= estado.indice()"></span>
                }
              </div>
            </div>
          </div>

          @if (estado.paso() !== 'categoria') {
            <div class="guardado-arriba">
              <p class="guardado"><pse-icono nombre="guardado" />{{ textos().guardado }}</p>
            </div>
          }

          <div class="columnas">
            @switch (estado.paso()) {
              @case ('categoria') {
                <pse-paso-categoria />
              }
              @case ('datos') {
                <pse-paso-datos />
              }
              @case ('representante') {
                <pse-paso-representante />
              }
              @case ('obra') {
                <pse-paso-obra />
              }
              @case ('declaraciones') {
                <pse-paso-declaraciones />
              }
              @case ('revision') {
                <pse-paso-revision />
              }
            }

            <aside
              [class]="'lateral recorte-lateral-' + recorte()"
              [attr.aria-label]="textos().lateral.nombre"
            >
              @if (resumen().length > 0) {
                <p class="lateral-titulo">{{ textos().lateral.titulo }}</p>
                <dl class="terminos">
                  @for (dato of resumen(); track dato.termino) {
                    <dt>{{ dato.termino }}</dt>
                    <dd>{{ dato.valor }}</dd>
                  }
                </dl>
                <hr />
              }
              @if (consejos().length > 0) {
                <p class="lateral-titulo">{{ textos().lateral.ayuda }}</p>
                <ul class="consejos">
                  @for (consejo of consejos(); track consejo) {
                    <li>
                      <pse-icono nombre="informacion" /><span>{{ consejo }}</span>
                    </li>
                  }
                </ul>
                <hr />
              }
              <p class="guardado"><pse-icono nombre="guardado" />{{ textos().guardado }}</p>
            </aside>

            <nav class="navegacion" [attr.aria-label]="textos().navegacion.nombre">
              @switch (estado.envio().tipo) {
                @case ('subiendo') {
                  <div
                    class="subida"
                    role="progressbar"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuenow]="porcentaje()"
                    [attr.aria-label]="textos().envio.subiendo"
                  >
                    <div class="subida-fila">
                      <span>{{ textos().envio.subiendo }}</span><span>{{ porcentaje() }} %</span>
                    </div>
                    <div class="subida-barra">
                      <div class="subida-relleno" [style.width.%]="porcentaje()"></div>
                    </div>
                    <p class="subida-nota">
                      <pse-icono nombre="informacion" [tamano]="18" />{{ textos().envio.noCierres }}
                    </p>
                  </div>
                }
                @case ('reintentando') {
                  <div class="subida interrumpida" role="status">
                    <div class="subida-fila">
                      <span>{{ textos().envio.interrumpida }}</span>
                    </div>
                    <div class="subida-barra">
                      <div class="subida-relleno" [style.width.%]="porcentaje()"></div>
                    </div>
                    <p class="subida-nota">
                      <pse-icono nombre="cambiar" [tamano]="18" />{{ reintento() }}
                    </p>
                  </div>
                }
                @default {
                  @if (nota(); as texto) {
                    <p class="navegacion-nota">
                      <pse-icono nombre="alerta" [tamano]="18" />{{ texto }}
                    </p>
                  }
                  @if (estado.indice() > 0) {
                    <button class="boton boton-secundario" type="button" (click)="estado.atras()">
                      <pse-icono nombre="atras" />{{ textos().navegacion.atras }}
                    </button>
                  } @else {
                    <span aria-hidden="true"></span>
                  }
                  @if (estado.paso() !== 'revision') {
                    <button
                      class="boton boton-seguir"
                      type="button"
                      [class.boton-primario]="!estado.detenido()"
                      [class.boton-inactivo]="estado.detenido()"
                      [attr.aria-disabled]="estado.detenido() || null"
                      (click)="continuar()"
                    >
                      {{ textos().navegacion.continuar }}<pse-icono nombre="flecha" />
                    </button>
                  } @else if (estado.envio().tipo === 'quieto') {
                    <button
                      class="boton boton-seguir boton-enviar"
                      type="button"
                      [class.boton-primario]="estado.verificacion() === 'lista'"
                      [class.boton-inactivo]="estado.verificacion() !== 'lista'"
                      [attr.aria-disabled]="estado.verificacion() !== 'lista' || null"
                      (click)="estado.enviar()"
                    >
                      {{ textos().navegacion.enviar }}<pse-icono nombre="subir" [tamano]="22" />
                    </button>
                  }
                }
              }
            </nav>
          </div>
        }
      </div>
    }
  `,
})
export class FormularioComponent implements OnInit {
  readonly textos = input.required<TextosPostular>();
  readonly instituciones = input.required<readonly string[]>();

  readonly estado = inject(EstadoPostulacion);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly inyector = inject(Injector);

  /** La página es estática: si ya cerró se sabe recién en el navegador. */
  readonly cerrada = signal(false);
  readonly textoCierre = computed(() =>
    rellenar(this.textos().envio.cerrada, { fecha: fechaLarga(CIERRE_POSTULACIONES) }),
  );

  readonly exito = computed(() => {
    const envio = this.estado.envio();
    return envio.tipo === 'exito' ? envio : null;
  });
  readonly recorte = computed(() => RECORTES[this.estado.paso()]);
  readonly consejos = computed<readonly string[]>(
    () => this.textos().lateral.consejos[this.estado.paso()],
  );
  readonly pasoDe = computed(() =>
    rellenar(this.textos().progreso.pasoDe, {
      numero: this.estado.indice() + 1,
      total: this.estado.pasos().length,
    }),
  );
  readonly porcentaje = computed(() => {
    const envio = this.estado.envio();
    return 'porcentaje' in envio ? envio.porcentaje : 0;
  });
  readonly reintento = computed(() => {
    const envio = this.estado.envio();
    if (envio.tipo !== 'reintentando') return '';
    return rellenar(this.textos().envio.reintento, {
      numero: envio.numero,
      total: REINTENTOS_SUBIDA,
    });
  });

  /** Qué falta para poder continuar, junto a los botones. */
  readonly nota = computed(() => {
    const categoria = this.estado.categoria();
    const extension = this.estado.extension();
    if (this.estado.paso() !== 'obra' || !categoria || !extension) return null;
    const { excedeNota, excedePaginasNota } = this.textos().obra;
    if (extension.estado === 'excede') return excedeNota;
    if (!extension.excedePaginas) return null;
    return rellenar(excedePaginasNota, { maximo: CATEGORIAS[categoria].paginasMax });
  });

  readonly resumen = computed(() => {
    const { lateral, categoria: textosCategoria } = this.textos();
    const categoria = this.estado.categoria();
    const primera = (texto: string): string => texto.trim().split(/\s+/)[0] ?? '';
    const { nombres, apellidos } = this.estado.valorDatos();
    const archivo = this.estado.archivo();
    const representante = this.estado.valorRepresentante().nombres.trim().split(/\s+/);
    // "Rosa Elena Llerena Toapanta" se resume como "Rosa Llerena".
    const apellido = representante[representante.length > 2 ? representante.length - 2 : 1] ?? '';

    return [
      {
        termino: lateral.categoria,
        valor: categoria ? textosCategoria.opciones[categoria].nombre : '',
      },
      { termino: lateral.participante, valor: `${primera(nombres)} ${primera(apellidos)}`.trim() },
      {
        termino: lateral.representante,
        valor: this.estado.esMenor() ? `${representante[0] ?? ''} ${apellido}`.trim() : '',
      },
      { termino: lateral.obra, valor: this.estado.valorObra().titulo },
      { termino: lateral.archivo, valor: archivo.tipo === 'listo' ? archivo.archivo.name : '' },
    ].filter(({ valor }) => valor !== '');
  });

  constructor() {
    afterNextRender(() => {
      const fase = faseConcurso(Date.now(), CIERRE_POSTULACIONES, INICIO_GALA);
      this.cerrada.set(fase !== 'abierta');
      this.estado.restaurar();
    });

    // Al cambiar de paso, la vista y el foco van al comienzo del nuevo.
    let anterior: string = this.estado.paso();
    effect(() => {
      const actual = this.exito() ? 'exito' : this.estado.paso();
      if (actual === anterior) return;
      anterior = actual;
      afterNextRender(() => this.irAlComienzo(), { injector: this.inyector });
    });
  }

  ngOnInit(): void {
    // Los pasos leen los textos desde el estado al crearse, después de este punto.
    this.estado.textos = this.textos();
    this.estado.instituciones = this.instituciones();
  }

  situacion(i: number): string {
    const { completado, actual } = this.textos().progreso;
    if (i < this.estado.indice()) return completado;
    return i === this.estado.indice() ? actual : '';
  }

  continuar(): void {
    if (this.estado.detenido() || this.estado.continuar()) return;
    afterNextRender(
      () =>
        this.elemento.nativeElement
          .querySelector<HTMLElement>('[aria-invalid="true"], .aviso-error button, .error')
          ?.focus(),
      { injector: this.inyector },
    );
  }

  avisarSiSube(evento: BeforeUnloadEvent): void {
    if (this.estado.enviando()) evento.preventDefault();
  }

  private irAlComienzo(): void {
    window.scrollTo({ top: 0 });
    this.elemento.nativeElement
      .querySelector<HTMLElement>('.paso-titulo, .exito-titulo')
      ?.focus({ preventScroll: true });
  }
}
