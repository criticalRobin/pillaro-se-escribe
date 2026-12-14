import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CATEGORIAS, CIERRE_POSTULACIONES } from '@/config/concurso';
import { fechaLarga } from '@/lib/fechas/formato';
import { numero } from '@/lib/formato';
import { rellenar } from '@/lib/texto';
import { ocultarCedula } from '@/lib/validation/cedula';
import { IconoComponent } from '../piezas/icono.component';
import { TurnstileComponent } from '../piezas/turnstile.component';
import { EstadoPostulacion, type IdPaso } from './estado';

interface Bloque {
  paso: IdPaso;
  titulo: string;
  datos: [termino: string, valor: string][];
}

@Component({
  selector: 'pse-paso-revision',
  imports: [IconoComponent, TurnstileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" tabindex="-1">{{ textos.titulo }}</h2>
      @if (alerta(); as aviso) {
        <section class="alerta" role="alert">
          <p class="alerta-texto">
            <pse-icono nombre="alerta" [tamano]="26" /><span>{{ aviso.texto }}</span>
          </p>
          @if (aviso.motivo === 'repetida') {
            <button class="boton boton-primario" type="button" (click)="estado.cambiarCategoria()">
              {{ envio.otraCategoria }}<pse-icono nombre="flecha" />
            </button>
          } @else if (aviso.motivo === 'fallo' || aviso.motivo === 'servidor') {
            <button
              class="boton"
              type="button"
              [class.boton-primario]="estado.verificacion() === 'lista'"
              [class.boton-inactivo]="estado.verificacion() !== 'lista'"
              [attr.aria-disabled]="estado.verificacion() !== 'lista' || null"
              (click)="estado.enviar()"
            >
              <pse-icono nombre="cambiar" />{{ envio.reintentar }}
            </button>
          }
        </section>
      }
      @for (bloque of bloques(); track bloque.paso) {
        <section class="resumen" [attr.aria-label]="bloque.titulo">
          <div class="resumen-cabecera">
            <h3 class="resumen-titulo">{{ bloque.titulo }}</h3>
            <button
              class="resumen-editar"
              type="button"
              [disabled]="estado.enviando()"
              (click)="estado.ir(bloque.paso)"
            >
              <pse-icono nombre="editar" [tamano]="16" />{{ textos.editar
              }}<span class="solo-lectores"> {{ bloque.titulo.toLowerCase() }}</span>
            </button>
          </div>
          <dl class="terminos">
            @for (dato of bloque.datos; track dato[0]) {
              <dt>{{ dato[0] }}</dt>
              <dd>{{ dato[1] }}</dd>
            }
          </dl>
        </section>
      }
      <p class="nota lista">
        <pse-icono nombre="correcto" [tamano]="22" />
        <span
          >{{ textos.declaraciones }}
          <button
            class="enlace-boton"
            type="button"
            [disabled]="estado.enviando()"
            (click)="estado.ir('declaraciones')"
          >
            {{ textos.revisarlas }}
          </button></span
        >
      </p>
      <p class="aviso-ambar">
        <pse-icono nombre="alerta" [tamano]="24" /><span>{{ textos.definitivo }}</span>
      </p>
      <!-- Turnstile ocupa lugar solo si pide una acción: por eso comparte caja con su aviso. -->
      <div>
        <div
          class="verificacion"
          role="group"
          [class.lista]="estado.verificacion() === 'lista'"
          [attr.aria-label]="textos.verificacion.nombre"
        >
          <pse-icono
            [nombre]="estado.verificacion() === 'fallida' ? 'alerta' : 'escudo'"
            [tamano]="26"
          />
          <span role="status"
            >{{ textos.verificacion[estado.verificacion()]
            }}<small>{{ textos.verificacion.detalle }}</small></span
          >
        </div>
        <pse-turnstile
          (aprobada)="aprobar($event)"
          (fallida)="estado.verificacion.set('fallida')"
          (lista)="conectar($event)"
        />
      </div>
    </div>
  `,
})
export class PasoRevisionComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.revision;
  readonly envio = this.estado.textos.envio;

  readonly alerta = computed(() => {
    const envio = this.estado.envio();
    const categoria = this.estado.categoria();
    if (envio.tipo !== 'alerta' || !categoria) return null;
    return {
      motivo: envio.motivo,
      texto: rellenar(this.envio[envio.motivo], {
        categoria: this.estado.textos.categoria.opciones[categoria].nombre,
        fecha: fechaLarga(CIERRE_POSTULACIONES),
      }),
    };
  });

  readonly bloques = computed<Bloque[]>(() => {
    const categoria = this.estado.categoria();
    const archivo = this.estado.archivo();
    if (!categoria || archivo.tipo !== 'listo') return [];

    const { textos } = this;
    const opcion = this.estado.textos.categoria.opciones[categoria];
    const datos = this.estado.valorDatos();
    const obra = this.estado.valorObra();
    const { pagina, paginas, palabras } = this.estado.textos.obra;
    const hojas = `${archivo.paginas} ${archivo.paginas === 1 ? pagina : paginas}`;

    return [
      {
        paso: 'categoria',
        titulo: textos.categoria,
        datos: [
          [textos.categoria, `${opcion.nombre} · ${opcion.publico}`],
          [textos.extension, rellenar(opcion.extension, CATEGORIAS[categoria])],
        ],
      },
      {
        paso: 'datos',
        titulo: textos.datos,
        datos: [
          [textos.nombre, `${datos.nombres} ${datos.apellidos}`],
          [textos.cedula, ocultarCedula(datos.cedula)],
          [textos.nacimiento, fechaLarga(`${this.estado.nacimiento()}T12:00:00-05:00`)],
          [textos.correo, datos.correo],
          [textos.celular, `09${datos.celular}`],
          ...this.siHay(textos.institucion, this.estado.esMenor() && this.estado.institucion()),
        ],
      },
      ...(this.estado.esMenor() ? [this.bloqueRepresentante()] : []),
      {
        paso: 'obra',
        titulo: textos.obra,
        datos: [
          [textos.tituloObra, obra.titulo],
          [textos.seudonimo, obra.seudonimo],
          [textos.archivo, `${archivo.archivo.name} · ${hojas}`],
          [textos.extension, `${numero(archivo.palabras)} ${palabras}`],
        ],
      },
    ];
  });

  private bloqueRepresentante(): Bloque {
    const { textos } = this;
    const { nombres, cedula, parentesco, celular, correo } = this.estado.valorRepresentante();
    const { parentescos } = this.estado.textos.representante;
    return {
      paso: 'representante',
      titulo: textos.representante,
      datos: [
        [textos.nombre, nombres],
        [textos.cedula, ocultarCedula(cedula)],
        ...this.siHay(textos.parentesco, parentesco && parentescos[parentesco]),
        [textos.celular, `09${celular}`],
        ...this.siHay(textos.correo, correo),
      ],
    };
  }

  private siHay(termino: string, valor: string | false): Bloque['datos'] {
    return valor ? [[termino, valor]] : [];
  }

  aprobar(codigo: string): void {
    this.estado.tokenVerificacion = codigo;
    this.estado.verificacion.set('lista');
  }

  conectar(renovar: () => void): void {
    this.estado.renovarVerificacion = () => {
      this.estado.verificacion.set('en_curso');
      renovar();
    };
  }
}
