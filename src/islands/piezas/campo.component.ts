import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { MensajeErrorComponent } from './mensaje-error.component';

/** Campo de texto con etiqueta visible, ayuda, contador y error. */
@Component({
  selector: 'pse-campo',
  imports: [ReactiveFormsModule, MensajeErrorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="campo" [class.con-error]="error() !== null">
      <label class="campo-nombre" [for]="campo()">
        {{ etiqueta() }}
        @if (opcional(); as nota) {
          <small>{{ nota }}</small>
        }
      </label>
      @if (solo() === 'celular') {
        <div class="celular">
          <span class="celular-prefijo" aria-hidden="true">09</span>
          <input
            class="control"
            type="text"
            inputmode="numeric"
            [id]="campo()"
            [formControl]="control()"
            [attr.aria-label]="nombreCompleto()"
            [attr.autocomplete]="autocompletar()"
            [attr.aria-invalid]="error() !== null || null"
            [attr.aria-describedby]="descripcion()"
            (input)="limpiar()"
            (blur)="salir.emit()"
          />
        </div>
      } @else {
        <input
          class="control"
          [type]="tipo()"
          [id]="campo()"
          [formControl]="control()"
          [attr.inputmode]="solo() === 'cedula' ? 'numeric' : null"
          [attr.maxlength]="maximo()"
          [attr.autocomplete]="autocompletar()"
          [attr.autocapitalize]="tipo() === 'email' ? 'none' : null"
          [attr.aria-invalid]="error() !== null || null"
          [attr.aria-describedby]="descripcion()"
          (input)="limpiar()"
          (blur)="salir.emit()"
        />
      }
      @if (contar()) {
        <span class="cuenta-letras">{{ largo() }} / {{ maximo() }}</span>
      }
      @if (error(); as texto) {
        <pse-mensaje-error [para]="campo()" [texto]="texto" />
      }
      @if (ayuda(); as texto) {
        <p class="ayuda" [id]="campo() + '-ayuda'">{{ texto }}</p>
      }
    </div>
  `,
})
export class CampoComponent {
  /** `id` del control. No se llama `id` porque Angular lo repetiría en su propia etiqueta. */
  readonly campo = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly tipo = input<'text' | 'email'>('text');
  readonly solo = input<'cedula' | 'celular' | null>(null);
  /** Nombre para lectores de pantalla cuando la etiqueta no basta. */
  readonly nombreCompleto = input<string | null>(null);
  readonly autocompletar = input('off');
  readonly opcional = input<string | null>(null);
  readonly ayuda = input<string | null>(null);
  readonly maximo = input<number | null>(null);
  readonly largo = input(0);
  readonly contar = input(false);
  readonly error = input<string | null>(null);
  readonly salir = output();

  readonly descripcion = computed(
    () =>
      [this.error() && `${this.campo()}-error`, this.ayuda() && `${this.campo()}-ayuda`]
        .filter(Boolean)
        .join(' ') || null,
  );

  /** Deja solo dígitos en cédula y celular. Acepta un celular pegado completo, con su 09. */
  limpiar(): void {
    const solo = this.solo();
    if (!solo) return;
    const { value } = this.control();
    let digitos = value.replace(/\D/g, '');
    if (solo === 'celular' && digitos.length === 10 && digitos.startsWith('09')) {
      digitos = digitos.slice(2);
    }
    digitos = digitos.slice(0, 10);
    if (digitos !== value) this.control().setValue(digitos);
  }
}
