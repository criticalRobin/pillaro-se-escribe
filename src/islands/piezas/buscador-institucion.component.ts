import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormControl } from '@angular/forms';
import { EstadoPostulacion, OTRA_INSTITUCION } from '../postular/estado';
import { IconoComponent } from './icono.component';
import { MensajeErrorComponent } from './mensaje-error.component';

const simplificar = (texto: string): string =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Lista de unidades educativas con buscador. "Otra" está siempre al final. */
@Component({
  selector: 'pse-buscador-institucion',
  imports: [IconoComponent, MensajeErrorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja', '(document:pointerdown)': 'cerrarSiEsFuera($event)' },
  template: `
    <div class="campo" [class.con-error]="error() !== null" #caja>
      <span class="campo-nombre" id="institucion-nombre">{{ textos.institucion }}</span>
      <div class="desplegable">
        <button
          #boton
          class="control"
          type="button"
          id="institucion"
          aria-haspopup="listbox"
          aria-labelledby="institucion-nombre institucion"
          [class.sin-valor]="!valor()"
          [attr.aria-expanded]="abierto()"
          [attr.aria-describedby]="error() ? 'institucion-error' : null"
          [attr.aria-invalid]="error() !== null || null"
          (click)="abierto() ? cerrar() : abrir()"
          (keydown.arrowdown)="$event.preventDefault(); abrir()"
        >
          {{ textoElegido() }}
        </button>
        <span class="desplegable-flecha" [class.abierta]="abierto()"
          ><pse-icono nombre="desplegar" [grosor]="2.25"
        /></span>
      </div>
      @if (abierto()) {
        <div class="buscador">
          <div class="buscador-caja">
            <pse-icono nombre="buscar" />
            <input
              #filtro
              type="text"
              role="combobox"
              autocomplete="off"
              aria-expanded="true"
              aria-controls="institucion-lista"
              aria-autocomplete="list"
              [attr.aria-label]="textos.institucionBuscar"
              [attr.aria-activedescendant]="'institucion-' + activa()"
              [value]="busqueda()"
              (input)="buscar(filtro.value)"
              (keydown)="teclado($event)"
            />
          </div>
          <div
            class="buscador-lista"
            id="institucion-lista"
            role="listbox"
            [attr.aria-label]="textos.institucion"
          >
            @for (opcion of opciones(); track opcion.valor; let i = $index) {
              <div
                class="buscador-opcion"
                role="option"
                [id]="'institucion-' + i"
                [class.activa]="i === activa()"
                [class.otra]="opcion.valor === otra"
                [attr.aria-selected]="opcion.valor === valor()"
                (pointermove)="activa.set(i)"
                (click)="elegir(opcion.valor)"
              >
                {{ opcion.texto }}
                @if (opcion.valor === valor()) {
                  <pse-icono nombre="visto" [tamano]="18" [grosor]="2.5" />
                }
              </div>
            }
          </div>
        </div>
      }
      @if (error(); as texto) {
        <pse-mensaje-error para="institucion" [texto]="texto" />
      }
    </div>
  `,
})
export class BuscadorInstitucionComponent {
  private readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.datos;
  readonly otra = OTRA_INSTITUCION;

  readonly control = input.required<FormControl<string>>();
  readonly valor = input.required<string>();
  readonly error = input<string | null>(null);
  readonly salir = output();

  readonly abierto = signal(false);
  readonly busqueda = signal('');
  readonly activa = signal(0);

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly boton = viewChild.required<ElementRef<HTMLElement>>('boton');

  readonly opciones = computed(() => {
    const buscado = simplificar(this.busqueda().trim());
    return [
      ...this.estado.instituciones
        .filter((nombre) => simplificar(nombre).includes(buscado))
        .map((nombre) => ({ valor: nombre, texto: nombre })),
      { valor: OTRA_INSTITUCION, texto: this.textos.institucionOtra },
    ];
  });

  readonly textoElegido = computed(() => {
    if (this.valor() === OTRA_INSTITUCION) return this.textos.institucionOtra;
    return this.valor() || this.textos.institucionVacia;
  });

  abrir(): void {
    this.busqueda.set('');
    this.activa.set(
      Math.max(
        0,
        this.opciones().findIndex(({ valor }) => valor === this.valor()),
      ),
    );
    this.abierto.set(true);
    // El cuadro de búsqueda todavía no existe: aparece después de este cambio.
    setTimeout(() => {
      this.caja().nativeElement.querySelector('input')?.focus();
      this.mostrarActiva();
    });
  }

  cerrar(): void {
    this.abierto.set(false);
    this.salir.emit();
  }

  cerrarSiEsFuera({ target }: Event): void {
    if (this.abierto() && !this.caja().nativeElement.contains(target as Node)) this.cerrar();
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    this.activa.set(0);
  }

  elegir(valor: string): void {
    this.control().setValue(valor);
    this.cerrar();
    this.boton().nativeElement.focus();
  }

  teclado(evento: KeyboardEvent): void {
    const ultima = this.opciones().length - 1;
    const mover = (posicion: number): void => {
      evento.preventDefault();
      this.activa.set(Math.min(ultima, Math.max(0, posicion)));
      setTimeout(() => this.mostrarActiva());
    };
    switch (evento.key) {
      case 'ArrowDown':
        return mover(this.activa() + 1);
      case 'ArrowUp':
        return mover(this.activa() - 1);
      case 'Enter': {
        evento.preventDefault();
        const opcion = this.opciones()[this.activa()];
        if (opcion) this.elegir(opcion.valor);
        return;
      }
      case 'Escape':
        this.cerrar();
        this.boton().nativeElement.focus();
        return;
      case 'Tab':
        this.cerrar();
    }
  }

  private mostrarActiva(): void {
    this.caja()
      .nativeElement.querySelector('.buscador-opcion.activa')
      ?.scrollIntoView({ block: 'nearest' });
  }
}
