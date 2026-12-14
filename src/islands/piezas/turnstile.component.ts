import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  output,
  viewChild,
} from '@angular/core';

interface Turnstile {
  render(elemento: HTMLElement, opciones: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}

const DIRECCION = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let carga: Promise<Turnstile> | null = null;

function cargarTurnstile(): Promise<Turnstile> {
  carga ??= new Promise<Turnstile>((resolver, rechazar) => {
    const script = document.createElement('script');
    script.src = DIRECCION;
    script.async = true;
    script.onload = () => {
      const { turnstile } = window as unknown as { turnstile?: Turnstile };
      if (turnstile) resolver(turnstile);
      else rechazar(new Error('Turnstile no quedó disponible'));
    };
    script.onerror = () => rechazar(new Error('No se pudo cargar Turnstile'));
    document.head.append(script);
  }).catch((error: unknown) => {
    carga = null;
    throw error;
  });
  return carga;
}

/** Verificación anti-robots de Cloudflare. Solo aparece si necesita que la persona haga algo. */
@Component({
  selector: 'pse-turnstile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sin-caja' },
  template: `<div #lugar></div>`,
})
export class TurnstileComponent {
  readonly aprobada = output<string>();
  readonly fallida = output();
  /** Entrega la función para pedir un código nuevo. */
  readonly lista = output<() => void>();

  private readonly lugar = viewChild.required<ElementRef<HTMLElement>>('lugar');
  private clave = '';

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(async () => {
      try {
        const { PUBLIC_TURNSTILE_SITE_KEY } = await import('astro:env/client');
        this.clave = PUBLIC_TURNSTILE_SITE_KEY;
        const turnstile = await cargarTurnstile();
        if (destruir.destroyed) return;
        const id = turnstile.render(this.lugar().nativeElement, {
          sitekey: this.clave,
          appearance: 'interaction-only',
          size: 'flexible',
          language: 'es',
          callback: (codigo: string) => this.aprobada.emit(codigo),
          'expired-callback': () => turnstile.reset(id),
          'error-callback': () => {
            this.fallida.emit();
            return true;
          },
        });
        this.lista.emit(() => turnstile.reset(id));
        destruir.onDestroy(() => turnstile.remove(id));
      } catch {
        if (!destruir.destroyed) this.fallida.emit();
      }
    });
  }
}
