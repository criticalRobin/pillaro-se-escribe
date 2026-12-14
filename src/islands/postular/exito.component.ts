import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ETAPAS, INICIO_GALA } from '@/config/concurso';
import { diaYMes, fechaLarga, hora24, rangoCorto } from '@/lib/fechas/formato';
import { rellenar } from '@/lib/texto';
import { IconoComponent, PlumaComponent } from '../piezas/icono.component';
import { EstadoPostulacion, type EstadoEnvio } from './estado';

const MILISEGUNDOS_AVISO = 3000;

@Component({
  selector: 'pse-exito',
  imports: [IconoComponent, PlumaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <section class="exito" aria-labelledby="titulo-exito">
      @for (adorno of ['uno', 'dos', 'tres', 'cuatro']; track adorno) {
        <svg [attr.class]="'adorno toque-' + adorno" aria-hidden="true" viewBox="0 0 60 60">
          <path class="lados" d="M30 6c3 0 4 14 3 22-1 3-5 3-6 0-1-8 0-22 3-22Z" />
          <path class="centro" d="M50 18c2 2-6 12-12 16-3 1-5-2-3-4 5-6 13-14 15-12Z" />
          <path class="lados" d="M10 18c2-2 10 6 15 12 2 2 0 5-3 4-6-4-14-14-12-16Z" />
        </svg>
      }
      <span class="adorno pluma-azul"><pse-pluma /></span>
      <span class="adorno pluma-amarilla"><pse-pluma /></span>
      <div class="exito-centro">
        <div class="exito-sello" aria-hidden="true"><pse-pluma /></div>
        <p class="exito-etiqueta">
          <pse-icono nombre="correcto" [tamano]="18" [grosor]="2.25" />{{ textos.etiqueta }}
        </p>
        <h1 class="exito-titulo" id="titulo-exito" tabindex="-1">{{ textos.titulo }}</h1>
        <div class="codigo recorte-formulario-codigo">
          <p class="codigo-nombre">{{ textos.codigo }}</p>
          <p class="codigo-numero">{{ resultado().codigo }}</p>
          <button class="boton boton-secundario boton-mini" type="button" (click)="copiarCodigo()">
            <pse-icono [nombre]="aviso() === 'codigo' ? 'visto' : 'copiar'" [tamano]="18" />
            <span aria-live="polite">{{
              aviso() === 'codigo' ? textos.copiado : textos.copiar
            }}</span>
          </button>
        </div>
        <div class="exito-datos">
          <dl class="terminos">
            <dt>{{ textos.nombreObra }}</dt>
            <dd>{{ estado.valorObra().titulo }}</dd>
            <dt>{{ textos.categoria }}</dt>
            <dd>{{ categoria() }}</dd>
            <dt>{{ textos.seudonimo }}</dt>
            <dd>{{ estado.valorObra().seudonimo }}</dd>
            <dt>{{ textos.recibida }}</dt>
            <dd>{{ recibida() }}</dd>
          </dl>
        </div>
        @if (resultado().correoEnviado) {
          <p class="aviso">
            <pse-icono nombre="correo" [tamano]="22" /><span>{{ textos.correo }}</span>
          </p>
        }
        <div class="siguientes">
          <p class="etiqueta">{{ textos.siguientes }}</p>
          <ol>
            <li class="etapa">
              <pse-icono nombre="estrella" [tamano]="24" [grosor]="1.75" />
              <span
                >{{ textos.evaluacion }}<br /><span class="fecha-etapa">{{
                  evaluacion
                }}</span></span
              >
            </li>
            <li class="flecha" aria-hidden="true"><pse-icono nombre="flecha" [tamano]="22" /></li>
            <li class="etapa">
              <pse-icono nombre="correo" [tamano]="24" [grosor]="1.75" />
              <span>{{ textos.finalistas }}</span>
            </li>
            <li class="flecha" aria-hidden="true"><pse-icono nombre="flecha" [tamano]="22" /></li>
            <li class="etapa">
              <pse-icono nombre="trofeo" [tamano]="24" [grosor]="1.75" />
              <span>{{ gala }}</span>
            </li>
          </ol>
        </div>
        <div class="exito-botones">
          <a class="boton boton-primario" href="/"
            >{{ textos.inicio }}<pse-icono nombre="flecha"
          /></a>
          <button class="boton boton-secundario" type="button" (click)="compartir()">
            <pse-icono nombre="compartir" />
            <span aria-live="polite">{{
              aviso() === 'enlace' ? textos.enlaceCopiado : textos.compartir
            }}</span>
          </button>
        </div>
      </div>
    </section>
  `,
})
export class ExitoComponent {
  readonly resultado = input.required<Extract<EstadoEnvio, { tipo: 'exito' }>>();

  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.exito;
  readonly evaluacion = rangoCorto(ETAPAS[2].inicio, ETAPAS[2].fin);
  readonly gala = rellenar(this.textos.gala, { fecha: diaYMes(INICIO_GALA) });
  readonly aviso = signal<'codigo' | 'enlace' | null>(null);

  readonly categoria = computed(() => {
    const id = this.estado.categoria();
    if (!id) return '';
    const { nombre, publico } = this.estado.textos.categoria.opciones[id];
    return `${nombre} · ${publico}`;
  });
  readonly recibida = computed(() => {
    const { confirmadoEn } = this.resultado();
    return `${fechaLarga(confirmadoEn)}, ${hora24(confirmadoEn)}`;
  });

  copiarCodigo(): Promise<void> {
    return this.copiar(this.resultado().codigo, 'codigo');
  }

  async compartir(): Promise<void> {
    const url = location.origin;
    const datos = {
      title: this.estado.textos.portada.titulo,
      text: this.textos.compartirTexto,
      url,
    };
    if (!('share' in navigator)) return this.copiar(url, 'enlace');
    // Cerrar el menú de compartir también llega aquí como error.
    await navigator.share(datos).catch(() => undefined);
  }

  private async copiar(texto: string, aviso: 'codigo' | 'enlace'): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.aviso.set(aviso);
      setTimeout(() => this.aviso.set(null), MILISEGUNDOS_AVISO);
    } catch {
      // Sin permiso para copiar: el código sigue a la vista para anotarlo.
    }
  }
}
