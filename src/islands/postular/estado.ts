import { computed, effect, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { map } from 'rxjs';
import { BORRADOR_HORAS, type IdCategoria } from '@/config/concurso';
import type textosPostular from '@/content/postular.json';
import { enviarPostulacion } from '@/lib/cliente/envio';
import { leerPdf, precargarLector, type ArchivoLeido, type ErrorArchivo } from '@/lib/pdf/leer';
import {
  DECLARACIONES,
  erroresDe,
  esIdCategoria,
  esquemaDatos,
  esquemaDeclaraciones,
  esquemaObra,
  esquemaRepresentante,
  type CodigoError,
  type Errores,
  type PARENTESCOS,
} from '@/lib/schemas/postulacion';
import { edadPermitida, edadEn, fechaEcuador, requiereRepresentante } from '@/lib/validation/edad';
import { evaluarExtension } from '@/lib/validation/extension';

export type TextosPostular = typeof textosPostular;
export type Parentesco = (typeof PARENTESCOS)[number];

const PASOS = ['categoria', 'datos', 'representante', 'obra', 'declaraciones', 'revision'] as const;
export type IdPaso = (typeof PASOS)[number];

export type EstadoArchivo =
  | { tipo: 'vacio' | 'leyendo' }
  | { tipo: 'error'; error: ErrorArchivo; bytes: number }
  | ({ tipo: 'listo' } & ArchivoLeido);

export type EstadoVerificacion = 'en_curso' | 'lista' | 'fallida';

export type EstadoEnvio =
  | { tipo: 'quieto' }
  | { tipo: 'subiendo'; porcentaje: number }
  | { tipo: 'reintentando'; numero: number; porcentaje: number }
  | { tipo: 'alerta'; motivo: 'fallo' | 'repetida' | 'limite' | 'servidor' | 'cerrada' }
  | { tipo: 'exito'; codigo: string; confirmadoEn: string; correoEnviado: boolean };

/** Valor del desplegable cuando la unidad educativa no está en la lista. */
export const OTRA_INSTITUCION = 'otra';

const NINGUNO: Errores = {};

const CLAVE_BORRADOR = 'pillaro-postulacion';

const texto = () => new FormControl('', { nonNullable: true });
const casilla = () => new FormControl(false, { nonNullable: true });

/** Señal con el contenido de un formulario, actualizada en cada cambio. */
function valorDe<T extends FormGroup>(formulario: T) {
  const leer = () => formulario.getRawValue() as ReturnType<T['getRawValue']>;
  return toSignal(formulario.valueChanges.pipe(map(leer)), { initialValue: leer() });
}

/** Todo lo que la persona lleva escrito y en qué paso va. Lo comparten los componentes del formulario. */
@Injectable()
export class EstadoPostulacion {
  textos!: TextosPostular;
  instituciones: readonly string[] = [];

  readonly datos = new FormGroup({
    nombres: texto(),
    apellidos: texto(),
    cedula: texto(),
    dia: texto(),
    mes: texto(),
    anio: texto(),
    correo: texto(),
    correoRepetido: texto(),
    /** Solo los 8 dígitos que siguen al 09. */
    celular: texto(),
    institucion: texto(),
    institucionOtra: texto(),
  });
  readonly representante = new FormGroup({
    nombres: texto(),
    cedula: texto(),
    parentesco: new FormControl<Parentesco | ''>('', { nonNullable: true }),
    celular: texto(),
    correo: texto(),
    consentimiento: casilla(),
  });
  readonly obra = new FormGroup({ titulo: texto(), seudonimo: texto() });
  readonly declaraciones = new FormGroup({
    original: casilla(),
    sin_ia: casilla(),
    sin_plagio: casilla(),
    difusion: casilla(),
    bases: casilla(),
  });

  readonly valorDatos = valorDe(this.datos);
  readonly valorRepresentante = valorDe(this.representante);
  readonly valorObra = valorDe(this.obra);
  readonly valorDeclaraciones = valorDe(this.declaraciones);

  readonly categoria = signal<IdCategoria | null>(null);
  readonly archivo = signal<EstadoArchivo>({ tipo: 'vacio' });
  readonly verificacion = signal<EstadoVerificacion>('en_curso');
  readonly envio = signal<EstadoEnvio>({ tipo: 'quieto' });
  readonly paso = signal<IdPaso>('categoria');

  /** Código de Turnstile. Sirve una sola vez. */
  tokenVerificacion: string | null = null;
  /** Pide a Turnstile un código nuevo. Lo asigna el componente de verificación. */
  renovarVerificacion: () => void = () => undefined;

  private readonly intentados = signal<ReadonlySet<IdPaso>>(new Set());
  private readonly tocados = signal<ReadonlySet<string>>(new Set());
  private readonly listoParaGuardar = signal(false);
  private editandoDesdeRevision = false;

  readonly esMenor = computed(() => {
    const categoria = this.categoria();
    return categoria !== null && requiereRepresentante(categoria);
  });

  /** Los adultos no tienen el paso del representante. */
  readonly pasos = computed(() =>
    PASOS.filter((id) => id !== 'representante' || this.categoria() === null || this.esMenor()),
  );
  readonly indice = computed(() => this.pasos().indexOf(this.paso()));

  readonly nacimiento = computed(() => {
    const { dia, mes, anio } = this.valorDatos();
    return dia && mes && anio ? `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}` : '';
  });

  /** `null` mientras falte la categoría o la fecha. */
  readonly edadCorrecta = computed(() => {
    const categoria = this.categoria();
    const nacimiento = this.nacimiento();
    if (!categoria || !nacimiento) return null;
    return edadPermitida(categoria, edadEn(nacimiento, fechaEcuador(Date.now())));
  });

  readonly institucion = computed(() => {
    const { institucion, institucionOtra } = this.valorDatos();
    return institucion === OTRA_INSTITUCION ? institucionOtra : institucion;
  });

  private readonly entradaDatos = computed(() => {
    const { nombres, apellidos, cedula, correo, celular } = this.valorDatos();
    return {
      nombres,
      apellidos,
      cedula,
      nacimiento: this.nacimiento(),
      correo,
      celular: celular && `09${celular}`,
      institucion: this.institucion(),
    };
  });

  private readonly entradaRepresentante = computed(() => {
    const valor = this.valorRepresentante();
    return { ...valor, celular: valor.celular && `09${valor.celular}` };
  });

  readonly extension = computed(() => {
    const categoria = this.categoria();
    const archivo = this.archivo();
    if (!categoria || archivo.tipo !== 'listo') return null;
    return evaluarExtension(categoria, archivo.palabras, archivo.paginas);
  });

  private readonly errores = computed<Record<IdPaso, Errores>>(() => {
    const categoria = this.categoria();
    return {
      categoria: categoria ? NINGUNO : { categoria: 'vacio' },
      datos: categoria ? this.erroresDatos(categoria) : {},
      representante: this.esMenor()
        ? this.revisar(esquemaRepresentante.safeParse(this.entradaRepresentante()))
        : {},
      obra: this.erroresObra(),
      declaraciones: this.revisar(esquemaDeclaraciones.safeParse(this.valorDeclaraciones())),
      revision: {},
    };
  });

  readonly declaracionesFaltantes = computed(
    () => DECLARACIONES.filter((id) => !this.valorDeclaraciones()[id]).length,
  );

  /** El botón de continuar se ve inactivo: falta algo que ya está explicado en pantalla. */
  readonly detenido = computed(() => {
    if (this.paso() === 'categoria') return this.categoria() === null;
    if (this.paso() !== 'obra') return false;
    const { tipo } = this.archivo();
    return tipo === 'error' || tipo === 'leyendo' || (this.extension()?.bloquea ?? false);
  });

  readonly enviando = computed(() => ['subiendo', 'reintentando'].includes(this.envio().tipo));

  constructor() {
    effect(() => {
      const borrador = {
        vence: Date.now() + BORRADOR_HORAS * 3_600_000,
        categoria: this.categoria(),
        // Sin cédulas ni casillas: un celular o una computadora del colegio puede ser compartido.
        datos: { ...this.valorDatos(), cedula: '' },
        representante: { ...this.valorRepresentante(), cedula: '', consentimiento: false },
        obra: this.valorObra(),
      };
      if (!this.listoParaGuardar()) return;
      try {
        localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(borrador));
      } catch {
        // Sin espacio o en modo privado: el formulario funciona igual, solo que no se guarda.
      }
    });
  }

  /** Recupera lo guardado y la categoría de la dirección. Solo en el navegador. */
  restaurar(): void {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_BORRADOR) ?? 'null');
      if (guardado?.vence > Date.now()) {
        if (esIdCategoria(guardado.categoria)) this.categoria.set(guardado.categoria);
        this.datos.patchValue(guardado.datos);
        this.representante.patchValue(guardado.representante);
        this.obra.patchValue(guardado.obra);
      } else {
        this.olvidar();
      }
    } catch {
      this.olvidar();
    }

    const pedida = new URLSearchParams(location.search).get('categoria');
    if (esIdCategoria(pedida)) this.categoria.set(pedida);
    this.listoParaGuardar.set(true);
  }

  private olvidar(): void {
    try {
      localStorage.removeItem(CLAVE_BORRADOR);
    } catch {
      // El navegador no permite guardar nada: no hay nada que borrar.
    }
  }

  /**
   * Código de error para mostrar junto a un campo. Espera a que la persona salga del campo,
   * y no reclama por un campo vacío hasta que intenta continuar.
   */
  error(paso: IdPaso, campo: string): CodigoError | null {
    const codigo = this.errores()[paso][campo];
    if (!codigo) return null;
    if (this.intentados().has(paso)) return codigo;
    return codigo !== 'vacio' && this.tocados().has(`${paso}.${campo}`) ? codigo : null;
  }

  /** Texto del error de un campo, o `null` si no hay nada que mostrar. */
  mensaje(paso: IdPaso, campo: string): string | null {
    const codigo = this.error(paso, campo);
    return codigo && this.textos.errores[codigo];
  }

  intentado(paso: IdPaso): boolean {
    return this.intentados().has(paso);
  }

  tocar(paso: IdPaso, campo: string): void {
    this.tocados.update((campos) => new Set(campos).add(`${paso}.${campo}`));
  }

  elegirCategoria(categoria: IdCategoria): void {
    this.categoria.set(categoria);
  }

  async elegirArchivo(archivo: File): Promise<void> {
    this.archivo.set({ tipo: 'leyendo' });
    const resultado = await leerPdf(archivo);
    this.archivo.set(
      resultado.ok
        ? { tipo: 'listo', ...resultado.leido }
        : { tipo: 'error', error: resultado.error, bytes: archivo.size },
    );
  }

  ir(paso: IdPaso, historial: 'nuevo' | 'ninguno' = 'nuevo'): void {
    if (paso === this.paso()) return;
    if (this.paso() === 'revision') this.editandoDesdeRevision = true;
    if (paso === 'revision') this.editandoDesdeRevision = false;
    if (paso === 'obra') precargarLector();
    this.envio.set({ tipo: 'quieto' });
    this.paso.set(paso);
    // Cada paso es una entrada del historial: "atrás" en el celular no saca del formulario.
    if (historial === 'nuevo') history.pushState({ paso }, '');
  }

  /** Atiende los botones de atrás y adelante del navegador. */
  volverDelHistorial(estado: unknown): void {
    if (this.enviando() || this.envio().tipo === 'exito') return;
    const pedido = (estado as { paso?: IdPaso } | null)?.paso ?? 'categoria';
    this.ir(this.pasoAlcanzable(pedido), 'ninguno');
  }

  /** Avanza si el paso está completo. Si no, muestra sus errores y devuelve `false`. */
  continuar(): boolean {
    const actual = this.paso();
    if (this.incompleto(actual)) {
      this.intentados.update((pasos) => new Set(pasos).add(actual));
      return false;
    }
    const siguiente = this.pasos()[this.indice() + 1];
    if (siguiente)
      this.ir(this.editandoDesdeRevision ? this.pasoAlcanzable('revision') : siguiente);
    return true;
  }

  atras(): void {
    const anterior = this.pasos()[this.indice() - 1];
    if (anterior) this.ir(anterior);
  }

  async enviar(): Promise<void> {
    const archivo = this.archivo();
    const pendiente = this.pasoAlcanzable('revision');
    if (pendiente !== 'revision' || archivo.tipo !== 'listo') {
      this.intentados.update((pasos) => new Set(pasos).add(pendiente));
      this.ir(pendiente);
      return;
    }
    if (this.enviando() || !this.tokenVerificacion) return;

    const entrada = {
      verificacion: this.tokenVerificacion,
      categoria: this.categoria(),
      datos: this.entradaDatos(),
      representante: this.esMenor() ? this.entradaRepresentante() : null,
      obra: this.valorObra(),
      declaraciones: this.valorDeclaraciones(),
      archivo: { bytes: archivo.bytes, sha256: archivo.sha256 },
    };

    let porcentaje = 0;
    this.envio.set({ tipo: 'subiendo', porcentaje });
    const resultado = await enviarPostulacion(entrada, archivo.archivo, {
      progreso: (valor) => {
        porcentaje = valor;
        this.envio.set({ tipo: 'subiendo', porcentaje });
      },
      reintento: (numero) => this.envio.set({ tipo: 'reintentando', numero, porcentaje }),
    });

    this.tokenVerificacion = null;
    if (resultado.ok) {
      this.listoParaGuardar.set(false);
      this.olvidar();
      this.envio.set({ ...resultado, tipo: 'exito' });
      return;
    }
    this.renovarVerificacion();
    this.atenderRechazo(resultado.error);
  }

  private atenderRechazo(
    error: Exclude<Awaited<ReturnType<typeof enviarPostulacion>>, { ok: true }>['error'],
  ): void {
    switch (error) {
      case 'repetida':
      case 'limite':
      case 'cerrada':
        this.envio.set({ tipo: 'alerta', motivo: error });
        return;
      case 'no_pdf':
      case 'ilegible':
        this.archivo.set({ tipo: 'error', error, bytes: 0 });
        this.ir('obra');
        return;
      case 'conexion':
      case 'sin_archivo':
      case 'vencida':
        this.envio.set({ tipo: 'alerta', motivo: 'fallo' });
        return;
      default:
        this.envio.set({ tipo: 'alerta', motivo: 'servidor' });
    }
  }

  /** Vuelve al primer paso para postular en otra categoría, sin perder los datos. */
  cambiarCategoria(): void {
    this.ir('categoria');
  }

  private incompleto(paso: IdPaso): boolean {
    return Object.keys(this.errores()[paso]).length > 0;
  }

  /** El paso pedido, o el primero que quede incompleto antes de él. */
  private pasoAlcanzable(pedido: IdPaso): IdPaso {
    const pasos = this.pasos();
    const limite = pasos.indexOf(pedido);
    const pendiente = pasos.findIndex((paso) => this.incompleto(paso));
    const alcanzable = pendiente >= 0 && pendiente < limite ? pendiente : limite;
    return pasos[alcanzable] ?? 'categoria';
  }

  private erroresObra(): Errores {
    const errores = this.revisar(esquemaObra(this.valorDatos()).safeParse(this.valorObra()));
    if (this.archivo().tipo !== 'listo' || this.extension()?.bloquea) errores.archivo = 'vacio';
    return errores;
  }

  private erroresDatos(categoria: IdCategoria): Errores {
    const { correo, correoRepetido, institucion } = this.valorDatos();
    const { institucion: errorInstitucion, ...errores } = this.revisar(
      esquemaDatos(categoria, Date.now()).safeParse(this.entradaDatos()),
    );
    if (errorInstitucion) {
      errores[institucion === OTRA_INSTITUCION ? 'institucionOtra' : 'institucion'] =
        errorInstitucion;
    }
    if (correoRepetido.trim() === '') errores.correoRepetido = 'vacio';
    else if (correoRepetido.trim().toLowerCase() !== correo.trim().toLowerCase()) {
      errores.correoRepetido = 'correo_distinto';
    }
    return errores;
  }

  private revisar(
    resultado: { success: true } | { success: false; error: Parameters<typeof erroresDe>[0] },
  ): Errores {
    return resultado.success ? {} : erroresDe(resultado.error);
  }
}
