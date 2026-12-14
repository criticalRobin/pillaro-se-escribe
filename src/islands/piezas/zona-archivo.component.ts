import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ARCHIVO_MAX_BYTES } from '@/config/concurso';
import { peso } from '@/lib/formato';
import { rellenar } from '@/lib/texto';
import { EstadoPostulacion } from '../postular/estado';
import { IconoComponent } from './icono.component';
import { MedidorComponent } from './medidor.component';
import { MensajeErrorComponent } from './mensaje-error.component';

/** Elegir o arrastrar el PDF, con sus errores y el medidor de extensión. */
@Component({
  selector: 'pse-zona-archivo',
  imports: [IconoComponent, MedidorComponent, MensajeErrorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="campo">
      <span class="campo-nombre" id="archivo-nombre">{{ textos.archivo }}</span>
      <input
        #entrada
        type="file"
        accept="application/pdf,.pdf"
        hidden
        (change)="recibir(entrada.files); entrada.value = ''"
      />
      @if (listo(); as archivo) {
        <div class="archivo" [class.con-error]="extension()?.bloquea">
          <div class="archivo-fila">
            <span class="archivo-hoja" aria-hidden="true">PDF</span>
            <div>
              <p class="archivo-nombre">{{ archivo.archivo.name }}</p>
              <p class="archivo-detalle">
                {{ tamano(archivo.bytes) }} ·
                <span [class.excede]="extension()?.excedePaginas"
                  >{{ archivo.paginas }}
                  {{ archivo.paginas === 1 ? textos.pagina : textos.paginas }}</span
                >
              </p>
            </div>
          </div>
          <button class="boton boton-secundario boton-mini" type="button" (click)="abrir()">
            <pse-icono nombre="cambiar" [tamano]="18" />{{ textos.cambiar }}
          </button>
          @if (estado.categoria(); as categoria) {
            @if (extension(); as extension) {
              <pse-medidor
                [categoria]="categoria"
                [palabras]="archivo.palabras"
                [paginas]="archivo.paginas"
                [extension]="extension"
              />
            }
          }
        </div>
      } @else {
        <div
          class="zona"
          role="group"
          aria-labelledby="archivo-nombre"
          [class.arrastrando]="arrastrando()"
          [class.con-error]="!arrastrando() && mensajeError() !== null"
          (dragover)="$event.preventDefault(); arrastrando.set(true)"
          (dragleave)="arrastrando.set(false)"
          (drop)="soltar($event)"
        >
          <span class="zona-icono">
            <pse-icono
              [nombre]="mensajeError() && !arrastrando() ? 'alerta' : 'documento'"
              [tamano]="40"
              [grosor]="1.75"
            />
          </span>
          @if (arrastrando()) {
            <p class="zona-titulo">{{ textos.suelta }}</p>
            <p class="zona-limites">{{ limites }}</p>
          } @else if (leyendo()) {
            <p class="zona-titulo" role="status">{{ textos.leyendo }}</p>
          } @else {
            @if (mensajeError(); as mensaje) {
              <p class="error" role="alert">
                <span
                  >{{ mensaje }}
                  @if (muestraGuia()) {
                    <button
                      class="enlace-boton fuerte"
                      type="button"
                      (click)="guiaAbierta.set(true)"
                    >
                      {{ textos.comoLoHago }}
                    </button>
                  }
                </span>
              </p>
            }
            <div class="zona-escritorio">
              <p class="zona-titulo">
                {{ mensajeError() ? textos.arrastraOtro : textos.arrastra }}
                <button class="enlace-boton" type="button" (click)="abrir()">
                  {{ textos.eligeEnlace }}
                </button>
              </p>
            </div>
            <div class="zona-movil">
              @if (!mensajeError()) {
                <p class="zona-titulo">{{ textos.sube }}</p>
              }
              <button
                class="boton boton-secundario"
                type="button"
                [class.boton-mini]="mensajeError() !== null"
                (click)="abrir()"
              >
                <pse-icono nombre="subir" [tamano]="mensajeError() ? 18 : 20" />{{
                  mensajeError() ? textos.elegirOtro : textos.elegir
                }}
              </button>
            </div>
            @if (!mensajeError()) {
              <p class="zona-limites">{{ limites }}</p>
            }
          }
        </div>
        @if (faltaArchivo(); as texto) {
          <pse-mensaje-error para="archivo" [texto]="texto" />
        }
      }
      @if (muestraGuia() && guiaAbierta()) {
        <section class="guia" [attr.aria-label]="textos.guia.nombre">
          <div class="guia-cabecera">
            <p class="titulo-3">{{ textos.guia.titulo }}</p>
            <button class="guia-cerrar" type="button" (click)="guiaAbierta.set(false)">
              <pse-icono nombre="cerrar" [tamano]="18" />{{ textos.guia.cerrar }}
            </button>
          </div>
          <ol>
            @for (paso of textos.guia.pasos; track $index) {
              <li>
                <span class="guia-numero">{{ $index + 1 }}</span>
                <span
                  ><b>{{ paso.donde }}</b> {{ paso.como }}</span
                >
              </li>
            }
          </ol>
        </section>
      }
    </div>
  `,
})
export class ZonaArchivoComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.obra;
  readonly extension = this.estado.extension;
  readonly tamano = peso;
  readonly limites = rellenar(this.textos.limites, { maximo: peso(ARCHIVO_MAX_BYTES) });

  readonly arrastrando = signal(false);
  readonly guiaAbierta = signal(false);

  private readonly entrada = viewChild.required<ElementRef<HTMLInputElement>>('entrada');

  readonly leyendo = computed(() => this.estado.archivo().tipo === 'leyendo');
  readonly listo = computed(() => {
    const archivo = this.estado.archivo();
    return archivo.tipo === 'listo' ? archivo : null;
  });
  readonly muestraGuia = computed(() => {
    const archivo = this.estado.archivo();
    return archivo.tipo === 'error' && archivo.error === 'no_pdf';
  });
  readonly mensajeError = computed(() => {
    const archivo = this.estado.archivo();
    if (archivo.tipo !== 'error') return null;
    return rellenar(this.textos.errores[archivo.error], {
      peso: peso(archivo.bytes),
      maximo: peso(ARCHIVO_MAX_BYTES),
    });
  });
  readonly faltaArchivo = computed(() =>
    this.estado.archivo().tipo === 'vacio' ? this.estado.mensaje('obra', 'archivo') : null,
  );

  abrir(): void {
    this.entrada().nativeElement.click();
  }

  soltar(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastrando.set(false);
    this.recibir(evento.dataTransfer?.files ?? null);
  }

  recibir(archivos: FileList | null): void {
    const archivo = archivos?.[0];
    if (!archivo) return;
    this.guiaAbierta.set(false);
    void this.estado.elegirArchivo(archivo);
  }
}
