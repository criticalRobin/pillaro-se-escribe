import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ReactiveFormsModule, type FormControl, type FormGroup } from '@angular/forms';
import { MESES } from '@/lib/fechas/formato';
import { fechaEcuador } from '@/lib/validation/edad';
import { IconoComponent } from './icono.component';
import { MensajeErrorComponent } from './mensaje-error.component';

const EDAD_MAXIMA = 100;
const EDAD_MINIMA = 5;

type Partes = { dia: FormControl<string>; mes: FormControl<string>; anio: FormControl<string> };

/** Fecha de nacimiento en tres listas. Solo ofrece días que existen en el mes elegido. */
@Component({
  selector: 'pse-fecha',
  imports: [ReactiveFormsModule, IconoComponent, MensajeErrorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <fieldset class="grupo" [class.con-error]="error() !== null">
      <legend class="campo-nombre">{{ etiqueta() }}</legend>
      <div class="fecha">
        @for (lista of listas(); track lista.id) {
          <div class="campo">
            <label [for]="'nacimiento-' + lista.id">{{ lista.nombre }}</label>
            <div class="desplegable">
              <select
                class="control"
                [id]="'nacimiento-' + lista.id"
                [formControl]="lista.control"
                [attr.autocomplete]="lista.autocompletar"
                [attr.aria-invalid]="error() !== null || null"
                [attr.aria-describedby]="error() ? 'nacimiento-error' : null"
                (change)="ajustarDia()"
                (blur)="salir.emit()"
              >
                <option value=""></option>
                @for (opcion of lista.opciones; track opcion.valor) {
                  <option [value]="opcion.valor">{{ opcion.texto }}</option>
                }
              </select>
              <span class="desplegable-flecha"
                ><pse-icono nombre="desplegar" [grosor]="2.25"
              /></span>
            </div>
          </div>
        }
      </div>
      @if (error(); as texto) {
        <pse-mensaje-error para="nacimiento" [texto]="texto" />
      }
    </fieldset>
  `,
})
export class FechaComponent {
  readonly etiqueta = input.required<string>();
  readonly nombres = input.required<{ dia: string; mes: string; anio: string }>();
  readonly controles = input.required<FormGroup<Partes>['controls']>();
  readonly mes = input.required<string>();
  readonly anio = input.required<string>();
  readonly error = input<string | null>(null);
  readonly salir = output();

  private readonly anioActual = Number(fechaEcuador(Date.now()).slice(0, 4));

  private readonly diasDelMes = computed(() => {
    const mes = Number(this.mes());
    // Sin año, febrero ofrece 29 días: se corrige al elegir uno que no sea bisiesto.
    const anio = Number(this.anio()) || 2000;
    return mes ? new Date(Date.UTC(anio, mes, 0)).getUTCDate() : 31;
  });

  readonly listas = computed(() => {
    const { dia, mes, anio } = this.controles();
    const nombres = this.nombres();
    const numeros = (cuantos: number, desde: number, paso: number) =>
      Array.from({ length: cuantos }, (_, i) => String(desde + i * paso)).map((valor) => ({
        valor,
        texto: valor,
      }));
    return [
      {
        id: 'dia',
        nombre: nombres.dia,
        control: dia,
        autocompletar: 'bday-day',
        opciones: numeros(this.diasDelMes(), 1, 1),
      },
      {
        id: 'mes',
        nombre: nombres.mes,
        control: mes,
        autocompletar: 'bday-month',
        opciones: MESES.map((nombre, i) => ({
          valor: String(i + 1),
          texto: nombre.charAt(0).toUpperCase() + nombre.slice(1),
        })),
      },
      {
        id: 'anio',
        nombre: nombres.anio,
        control: anio,
        autocompletar: 'bday-year',
        opciones: numeros(EDAD_MAXIMA - EDAD_MINIMA, this.anioActual - EDAD_MINIMA, -1),
      },
    ];
  });

  /** Si el día elegido no existe en el nuevo mes, se vuelve a pedir. */
  ajustarDia(): void {
    const { dia } = this.controles();
    if (Number(dia.value) > this.diasDelMes()) dia.setValue('');
  }
}
