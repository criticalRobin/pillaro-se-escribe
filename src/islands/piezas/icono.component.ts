import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ICONOS, type NombreIcono } from '@/components/ui/iconos';
import { PLUMA } from '@/components/ui/pluma';

/*
 * El <svg> completo entra como HTML porque el servidor no sabe escribir dentro de un SVG.
 * Es seguro: los trazos son constantes del código, nunca texto de una persona.
 */

/** Ícono de línea del diseño. Toma el color del texto. */
@Component({
  selector: 'pse-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja', '[innerHTML]': 'svg()' },
  template: '',
})
export class IconoComponent {
  readonly nombre = input.required<NombreIcono>();
  readonly tamano = input(20);
  readonly grosor = input(2);

  private readonly limpiador = inject(DomSanitizer);
  readonly svg = computed(() =>
    this.limpiador.bypassSecurityTrustHtml(
      `<svg class="icono-linea" aria-hidden="true" width="${this.tamano()}" height="${this.tamano()}" ` +
        `viewBox="0 0 24 24" stroke-width="${this.grosor()}">${ICONOS[this.nombre()]}</svg>`,
    ),
  );
}

/** Pluma del logo. Toma el color del texto. */
@Component({
  selector: 'pse-pluma',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja', '[innerHTML]': 'svg' },
  template: '',
})
export class PlumaComponent {
  readonly svg = inject(DomSanitizer).bypassSecurityTrustHtml(
    `<svg aria-hidden="true" viewBox="0 0 40 64">${PLUMA}</svg>`,
  );
}
