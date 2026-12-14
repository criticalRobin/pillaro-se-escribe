import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { PARENTESCOS } from '@/lib/schemas/postulacion';
import { CampoComponent } from '../piezas/campo.component';
import { CasillaComponent } from '../piezas/casilla.component';
import { IconoComponent } from '../piezas/icono.component';
import { MensajeErrorComponent } from '../piezas/mensaje-error.component';
import { EstadoPostulacion } from './estado';

@Component({
  selector: 'pse-paso-representante',
  imports: [
    ReactiveFormsModule,
    CampoComponent,
    CasillaComponent,
    IconoComponent,
    MensajeErrorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" tabindex="-1">{{ textos.titulo }}</h2>
      <p class="paso-bajada">{{ textos.bajada }}</p>
      <div class="campos">
        <pse-campo
          campo="representante-nombres"
          [etiqueta]="textos.nombres"
          [control]="campos.nombres"
          [error]="estado.mensaje('representante', 'nombres')"
          (salir)="estado.tocar('representante', 'nombres')"
        />
        <pse-campo
          campo="representante-cedula"
          solo="cedula"
          [etiqueta]="textos.cedula"
          [control]="campos.cedula"
          [error]="estado.mensaje('representante', 'cedula')"
          (salir)="estado.tocar('representante', 'cedula')"
        />
        <fieldset class="grupo">
          <legend class="campo-nombre">{{ textos.parentesco }}</legend>
          <div class="opciones-cortas">
            @for (opcion of parentescos; track opcion) {
              <label
                class="opcion-corta"
                [class.elegida]="estado.valorRepresentante().parentesco === opcion"
              >
                <input
                  class="solo-lectores"
                  type="radio"
                  name="parentesco"
                  [value]="opcion"
                  [formControl]="campos.parentesco"
                  [attr.aria-describedby]="
                    estado.mensaje('representante', 'parentesco') ? 'parentesco-error' : null
                  "
                />
                @if (estado.valorRepresentante().parentesco === opcion) {
                  <pse-icono nombre="visto" [tamano]="18" [grosor]="2.5" />
                }
                {{ textos.parentescos[opcion] }}
              </label>
            }
          </div>
          @if (estado.mensaje('representante', 'parentesco'); as texto) {
            <pse-mensaje-error para="parentesco" [texto]="texto" />
          }
        </fieldset>
        <pse-campo
          campo="representante-celular"
          solo="celular"
          [etiqueta]="textos.celular"
          [nombreCompleto]="estado.textos.datos.celularNombre"
          [control]="campos.celular"
          [error]="estado.mensaje('representante', 'celular')"
          (salir)="estado.tocar('representante', 'celular')"
        />
        <pse-campo
          campo="representante-correo"
          tipo="email"
          [etiqueta]="textos.correo"
          [opcional]="textos.opcional"
          [ayuda]="textos.correoAyuda"
          [control]="campos.correo"
          [error]="estado.mensaje('representante', 'correo')"
          (salir)="estado.tocar('representante', 'correo')"
        />
        <div class="campo">
          <pse-casilla
            [control]="campos.consentimiento"
            [marcada]="estado.valorRepresentante().consentimiento"
            [texto]="textos.consentimiento"
            [conError]="estado.mensaje('representante', 'consentimiento') !== null"
          />
          @if (estado.mensaje('representante', 'consentimiento'); as texto) {
            <pse-mensaje-error para="consentimiento" [texto]="texto" />
          }
        </div>
      </div>
    </div>
  `,
})
export class PasoRepresentanteComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.representante;
  readonly campos = this.estado.representante.controls;
  readonly parentescos = PARENTESCOS;
}
