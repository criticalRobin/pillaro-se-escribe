import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CATEGORIAS } from '@/config/concurso';
import { rellenar } from '@/lib/texto';
import { BuscadorInstitucionComponent } from '../piezas/buscador-institucion.component';
import { CampoComponent } from '../piezas/campo.component';
import { FechaComponent } from '../piezas/fecha.component';
import { IconoComponent } from '../piezas/icono.component';
import { EstadoPostulacion, OTRA_INSTITUCION } from './estado';

@Component({
  selector: 'pse-paso-datos',
  imports: [BuscadorInstitucionComponent, CampoComponent, FechaComponent, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `
    <div class="paso">
      <h2 class="paso-titulo" tabindex="-1">{{ textos.titulo }}</h2>
      <p class="paso-bajada">{{ textos.bajada }}</p>
      <div class="campos">
        <div class="dos-campos">
          <pse-campo
            campo="nombres"
            autocompletar="given-name"
            [etiqueta]="textos.nombres"
            [control]="campos.nombres"
            [error]="estado.mensaje('datos', 'nombres')"
            (salir)="estado.tocar('datos', 'nombres')"
          />
          <pse-campo
            campo="apellidos"
            autocompletar="family-name"
            [etiqueta]="textos.apellidos"
            [control]="campos.apellidos"
            [error]="estado.mensaje('datos', 'apellidos')"
            (salir)="estado.tocar('datos', 'apellidos')"
          />
        </div>
        <pse-campo
          campo="cedula"
          solo="cedula"
          [etiqueta]="textos.cedula"
          [ayuda]="textos.cedulaAyuda"
          [control]="campos.cedula"
          [error]="estado.mensaje('datos', 'cedula')"
          (salir)="estado.tocar('datos', 'cedula')"
        />
        <pse-fecha
          [etiqueta]="textos.nacimiento"
          [nombres]="textos"
          [controles]="campos"
          [mes]="estado.valorDatos().mes"
          [anio]="estado.valorDatos().anio"
          [error]="errorFecha()"
          (salir)="estado.tocar('datos', 'nacimiento')"
        />
        @if (estado.edadCorrecta() === false && avisoEdad(); as aviso) {
          <div class="aviso-error" role="alert">
            <pse-icono nombre="alerta" [tamano]="22" />
            <div>
              <b>{{ aviso.fuerte }}</b> {{ aviso.resto }}<br />
              <button
                class="enlace-boton fuerte alto"
                type="button"
                (click)="estado.cambiarCategoria()"
              >
                {{ textos.cambiarCategoria }}
              </button>
            </div>
          </div>
        } @else if (estado.edadCorrecta() && estado.esMenor()) {
          <p class="aviso">
            <pse-icono nombre="informacion" [tamano]="22" /><span>{{ textos.menor }}</span>
          </p>
        }
        <pse-campo
          campo="correo"
          tipo="email"
          autocompletar="email"
          [etiqueta]="textos.correo"
          [ayuda]="textos.correoAyuda"
          [control]="campos.correo"
          [error]="estado.mensaje('datos', 'correo')"
          (salir)="estado.tocar('datos', 'correo')"
        />
        <pse-campo
          campo="correo-repetido"
          tipo="email"
          autocompletar="email"
          [etiqueta]="textos.correoRepetido"
          [control]="campos.correoRepetido"
          [error]="estado.mensaje('datos', 'correoRepetido')"
          (salir)="estado.tocar('datos', 'correoRepetido')"
        />
        <pse-campo
          campo="celular"
          solo="celular"
          [etiqueta]="textos.celular"
          [nombreCompleto]="textos.celularNombre"
          [control]="campos.celular"
          [error]="estado.mensaje('datos', 'celular')"
          (salir)="estado.tocar('datos', 'celular')"
        />
        @if (estado.esMenor()) {
          <pse-buscador-institucion
            [control]="campos.institucion"
            [valor]="estado.valorDatos().institucion"
            [error]="estado.mensaje('datos', 'institucion')"
            (salir)="estado.tocar('datos', 'institucion')"
          />
          @if (estado.valorDatos().institucion === otra) {
            <pse-campo
              campo="institucion-otra"
              autocompletar="organization"
              [etiqueta]="textos.institucionNombre"
              [control]="campos.institucionOtra"
              [error]="estado.mensaje('datos', 'institucionOtra')"
              (salir)="estado.tocar('datos', 'institucionOtra')"
            />
          }
        }
      </div>
    </div>
  `,
})
export class PasoDatosComponent {
  readonly estado = inject(EstadoPostulacion);
  readonly textos = this.estado.textos.datos;
  readonly campos = this.estado.datos.controls;
  readonly otra = OTRA_INSTITUCION;

  /** La edad tiene su propio aviso, más completo que el error del campo. */
  readonly errorFecha = computed(() =>
    this.estado.error('datos', 'nacimiento') === 'edad'
      ? null
      : this.estado.mensaje('datos', 'nacimiento'),
  );

  readonly avisoEdad = computed(() => {
    const categoria = this.estado.categoria();
    if (!categoria) return null;
    const { fuerte, resto } = this.estado.esMenor()
      ? this.textos.edadMenores
      : this.textos.edadAdultos;
    const { nombre } = this.estado.textos.categoria.opciones[categoria];
    return { fuerte: rellenar(fuerte, { ...CATEGORIAS[categoria], categoria: nombre }), resto };
  });
}
