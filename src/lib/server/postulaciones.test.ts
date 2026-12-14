import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CIERRE_POSTULACIONES } from '../../config/concurso';
import type { Archivos } from './archivos';
import type { Correo } from './correo';
import type { Mensaje } from './correos/confirmacion';
import { confirmar, iniciar, limpiar, type Servicios } from './postulaciones';
import { crearBasePrueba, type BasePrueba } from './pruebas/base';
import { crearPdf, palabrasDePrueba } from './pruebas/pdf';
import { hashConClave, sha256 } from './secretos';

const AHORA = Date.parse('2026-12-14T12:00:00-05:00');
const IP = '190.15.1.1';
// Cédula de ejemplo con dígito verificador correcto.
const CEDULA = '1710034065';

/** S3 de mentira: un mapa en memoria. */
function archivosDePrueba(): Archivos & { objetos: Map<string, Uint8Array> } {
  const objetos = new Map<string, Uint8Array>();
  return {
    objetos,
    permitirSubida: async (clave) => ({ url: 'https://s3.prueba', campos: { key: clave } }),
    leer: async (clave) => objetos.get(clave) ?? null,
    guardar: async (clave, datos) => void objetos.set(clave, datos),
    borrar: async (clave) => void objetos.delete(clave),
  };
}

/** Gmail de mentira: guarda lo enviado, o falla con las direcciones indicadas. */
function correoDePrueba(): Correo & {
  enviados: { para: string; mensaje: Mensaje }[];
  fallan: Set<string>;
} {
  const enviados: { para: string; mensaje: Mensaje }[] = [];
  const fallan = new Set<string>();
  return {
    enviados,
    fallan,
    async enviar(para, mensaje) {
      if (fallan.has(para)) {
        throw Object.assign(new Error(`rechazado: ${para}`), { codigo: 'EAUTH 535' });
      }
      enviados.push({ para, mensaje });
    },
  };
}

let base: BasePrueba;
let correo: ReturnType<typeof correoDePrueba>;
let archivos: ReturnType<typeof archivosDePrueba>;
let servicios: Servicios;

beforeAll(async () => {
  base = await crearBasePrueba();
}, 60_000);

beforeEach(async () => {
  await base.pg.exec(`
    delete from postulaciones; delete from intentos; update contadores set ultimo = 0;
  `);
  archivos = archivosDePrueba();
  correo = correoDePrueba();
  servicios = {
    base,
    archivos,
    correo,
    sitio: 'https://sitio.prueba',
    esHumano: async (codigo) => codigo === 'humano',
    hash: hashConClave('clave-de-prueba'),
    ahora: () => AHORA,
  };
});

const cuento = crearPdf([palabrasDePrueba(600)]);
const poema = crearPdf([palabrasDePrueba(80)]);

const declaraciones = {
  original: true,
  sin_ia: true,
  sin_plagio: true,
  difusion: true,
  bases: true,
};

function entrada(pdf: Uint8Array, cambios: Record<string, unknown> = {}) {
  return {
    verificacion: 'humano',
    categoria: 'cuento',
    datos: {
      nombres: 'Diego Alejandro',
      apellidos: 'Chicaiza Mena',
      cedula: CEDULA,
      nacimiento: '1998-08-03',
      correo: 'diego@correo.com',
      celular: '0991234567',
    },
    obra: { titulo: 'El último diablo', seudonimo: 'Cuernos de Barro' },
    declaraciones,
    archivo: { bytes: pdf.byteLength, sha256: sha256(pdf) },
    ...cambios,
  };
}

const entradaMenor = (pdf: Uint8Array) =>
  entrada(pdf, {
    categoria: 'poesia',
    datos: {
      ...entrada(pdf).datos,
      nacimiento: '2010-05-14',
      institucion: 'Unidad Educativa Los Andes',
    },
    representante: {
      nombres: 'Rosa Elena Llerena',
      cedula: CEDULA,
      parentesco: 'madre',
      celular: '0998765432',
      correo: '',
      consentimiento: true,
    },
  });

async function iniciarBien(pdf: Uint8Array, datos: unknown = entrada(pdf)) {
  const inicio = await iniciar(datos, IP, servicios);
  if (!inicio.ok) throw new Error(`No inició: ${JSON.stringify(inicio)}`);
  return inicio;
}

async function subir(inicio: { subida: { campos: Record<string, string> } }, pdf: Uint8Array) {
  archivos.objetos.set(inicio.subida.campos.key ?? '', pdf);
}

async function postular(pdf: Uint8Array, datos: unknown = entrada(pdf)) {
  const inicio = await iniciarBien(pdf, datos);
  await subir(inicio, pdf);
  return { inicio, fin: await confirmar({ id: inicio.id, token: inicio.token }, servicios) };
}

const filas = async (sql: string) => (await base.pg.query<Record<string, unknown>>(sql)).rows;

describe('recorrido completo', () => {
  it('recibe un cuento y deja el archivo en su lugar definitivo', async () => {
    const { inicio, fin } = await postular(cuento);
    expect(fin).toMatchObject({ ok: true, codigo: 'CUE-001', correoEnviado: true });
    expect([...archivos.objetos.keys()]).toEqual([`obras/cuento/${inicio.id}.pdf`]);

    const [fila] = await filas('select * from postulaciones');
    expect(fila).toMatchObject({
      estado: 'recibida',
      codigo: 'CUE-001',
      edad_al_envio: 28,
      palabras: 600,
      paginas: 1,
      archivo_key: `obras/cuento/${inicio.id}.pdf`,
      alertas: [],
    });
    expect(fila?.declaraciones).toHaveProperty('sin_ia', '2026-12-14T17:00:00.000Z');
    expect(await filas('select * from representantes')).toHaveLength(0);
  });

  it('recibe un poema con su representante, sin correo', async () => {
    const { fin } = await postular(poema, entradaMenor(poema));
    expect(fin).toMatchObject({ ok: true, codigo: 'POE-001' });
    const [representante] = await filas('select * from representantes');
    expect(representante).toMatchObject({ parentesco: 'madre', correo: null });
    expect(representante?.consentimiento_en).toBeInstanceOf(Date);
  });

  it('numera por categoría, sin saltos aunque una confirmación falle', async () => {
    const otro = (cedula: string) =>
      entrada(cuento, { datos: { ...entrada(cuento).datos, cedula } });
    await postular(cuento);
    const fallida = await iniciarBien(cuento, otro('1713175071'));
    await confirmar({ id: fallida.id, token: fallida.token }, servicios);
    const { fin } = await postular(cuento, otro('0926687856'));
    expect(fin).toMatchObject({ codigo: 'CUE-002' });
  });

  it('el código sigue creciendo después de 999', async () => {
    await base.pg.exec('update contadores set ultimo = 999');
    expect((await postular(cuento)).fin).toMatchObject({ codigo: 'CUE-1000' });
  });
});

describe('iniciar', () => {
  it('cierra un instante después de la hora límite', async () => {
    const cierre = Date.parse(CIERRE_POSTULACIONES);
    const a = (momento: number) =>
      iniciar(entrada(cuento), IP, { ...servicios, ahora: () => momento });
    expect(await a(cierre)).toMatchObject({ ok: true });
    expect(await a(cierre + 1)).toEqual({ ok: false, error: 'cerrada' });
  });

  it('rechaza datos inválidos y robots sin tocar la base', async () => {
    expect(await iniciar(null, IP, servicios)).toMatchObject({ error: 'datos' });
    expect(await iniciar(entrada(cuento, { verificacion: 'robot' }), IP, servicios)).toEqual({
      ok: false,
      error: 'verificacion',
    });
    expect(await filas('select * from postulaciones')).toHaveLength(0);
    expect(await filas('select * from intentos')).toHaveLength(0);
  });

  it('una obra ya recibida bloquea la misma categoría, pero no otra', async () => {
    await postular(cuento);
    expect(await iniciar(entrada(cuento), IP, servicios)).toEqual({
      ok: false,
      error: 'repetida',
    });
    expect(await iniciar(entrada(cuento, { categoria: 'reportaje' }), IP, servicios)).toMatchObject(
      { ok: true },
    );
  });

  it('un intento sin terminar se reemplaza, junto con su archivo', async () => {
    const primero = await iniciarBien(cuento);
    await subir(primero, cuento);
    const { inicio, fin } = await postular(cuento);
    expect(fin).toMatchObject({ ok: true });
    expect([...archivos.objetos.keys()]).toEqual([`obras/cuento/${inicio.id}.pdf`]);
    expect(await confirmar({ id: primero.id, token: primero.token }, servicios)).toEqual({
      ok: false,
      error: 'vencida',
    });
  });

  it('frena al sexto intento con la misma cédula y lo olvida una hora después', async () => {
    for (let i = 0; i < 5; i++) await iniciarBien(cuento);
    expect(await iniciar(entrada(cuento), 'otra-ip', servicios)).toEqual({
      ok: false,
      error: 'limite',
    });
    await base.pg.exec("update intentos set creado_en = now() - interval '61 minutes'");
    expect(await iniciar(entrada(cuento), IP, servicios)).toMatchObject({ ok: true });
  });

  it('frena a una IP después de 60 intentos, sin afectar a las demás', async () => {
    await base.pg.query(
      `insert into intentos (origen, hash) select 'ip', $1 from generate_series(1, 60)`,
      [servicios.hash(IP)],
    );
    expect(await iniciar(entrada(cuento), IP, servicios)).toMatchObject({ error: 'limite' });
    expect(await iniciar(entrada(cuento), '1.1.1.1', servicios)).toMatchObject({ ok: true });
  });

  it('no guarda la IP, la cédula ni el token a la vista fuera de su columna', async () => {
    const { token } = await iniciarBien(cuento);
    const intentos = JSON.stringify(await filas('select * from intentos'));
    expect(intentos).not.toContain(IP);
    expect(intentos).not.toContain(CEDULA);
    expect(JSON.stringify(await filas('select * from postulaciones'))).not.toContain(token);
  });
});

describe('confirmar', () => {
  it('repetir la llamada devuelve el mismo código', async () => {
    const { inicio, fin } = await postular(cuento);
    expect(await confirmar({ id: inicio.id, token: inicio.token }, servicios)).toEqual(fin);
    expect(await filas('select * from postulaciones')).toHaveLength(1);
  });

  it('dos confirmaciones a la vez reciben un solo código', async () => {
    const inicio = await iniciarBien(cuento);
    await subir(inicio, cuento);
    const pedido = { id: inicio.id, token: inicio.token };
    const [a, b] = await Promise.all([confirmar(pedido, servicios), confirmar(pedido, servicios)]);
    expect(a).toMatchObject({ ok: true, codigo: 'CUE-001' });
    expect(b).toMatchObject({ ok: true, codigo: 'CUE-001' });
  });

  it('rechaza un token ajeno o mal formado', async () => {
    const inicio = await iniciarBien(cuento);
    await subir(inicio, cuento);
    for (const pedido of [
      { id: inicio.id, token: 'x'.repeat(43) },
      { id: inicio.id },
      { id: "' or 1=1", token: inicio.token },
      null,
    ]) {
      expect(await confirmar(pedido, servicios)).toEqual({ ok: false, error: 'vencida' });
    }
  });

  it('sin archivo, o con uno distinto al anunciado, deja volver a subir', async () => {
    const inicio = await iniciarBien(cuento);
    const pedido = { id: inicio.id, token: inicio.token };
    expect(await confirmar(pedido, servicios)).toEqual({ ok: false, error: 'sin_archivo' });
    await subir(inicio, poema);
    expect(await confirmar(pedido, servicios)).toEqual({ ok: false, error: 'sin_archivo' });
    await subir(inicio, cuento);
    expect(await confirmar(pedido, servicios)).toMatchObject({ ok: true });
  });

  it('descarta lo que no cumple y libera la cédula', async () => {
    const texto = (valor: string) => new TextEncoder().encode(valor);
    const casos: [Uint8Array, string, string][] = [
      [texto('no soy un pdf'), 'cuento', 'no_pdf'],
      [texto('%PDF-1.4 pero roto'), 'cuento', 'ilegible'],
      [crearPdf([palabrasDePrueba(5)]), 'cuento', 'ilegible'],
      [crearPdf([palabrasDePrueba(991)]), 'cuento', 'excede'],
      [crearPdf([palabrasDePrueba(40), palabrasDePrueba(40)]), 'poesia', 'excede_paginas'],
    ];
    for (const [pdf, categoria, error] of casos) {
      const datos = categoria === 'poesia' ? entradaMenor(pdf) : entrada(pdf);
      expect((await postular(pdf, datos)).fin).toEqual({ ok: false, error });
      expect(archivos.objetos.size).toBe(0);
      expect(await filas('select * from postulaciones')).toHaveLength(0);
      await base.pg.exec('delete from intentos');
    }
  });

  it('acepta hasta el 10 % sobre el máximo', async () => {
    expect((await postular(crearPdf([palabrasDePrueba(990)]))).fin).toMatchObject({ ok: true });
  });

  it('cambiar el archivo después de confirmar no cambia la obra', async () => {
    const { inicio } = await postular(cuento);
    await subir(inicio, poema);
    expect(archivos.objetos.get(`obras/cuento/${inicio.id}.pdf`)).toEqual(cuento);
  });
});

describe('alertas', () => {
  const de = (cedula: string, pdf: Uint8Array) =>
    entrada(pdf, { datos: { ...entrada(pdf).datos, cedula } });
  const alertas = async () =>
    (await filas("select alertas from postulaciones where codigo = 'CUE-002'"))[0]?.alertas;

  it('avisa si el PDF lleva el nombre real', async () => {
    const pdf = crearPdf([['Autor:', 'Diego', 'Chicaiza', ...palabrasDePrueba(600)]]);
    await postular(pdf);
    const [fila] = await filas('select alertas from postulaciones');
    expect(fila?.alertas).toEqual([{ tipo: 'nombre_en_texto' }]);
  });

  it('avisa si el archivo es idéntico a otro', async () => {
    await postular(cuento);
    await postular(cuento, de('1713175071', cuento));
    expect(await alertas()).toEqual([{ tipo: 'archivo_identico', codigo: 'CUE-001' }]);
  });

  it('avisa si el texto se parece a otro, y no si es distinto', async () => {
    await postular(crearPdf([palabrasDePrueba(600, 3)]));
    const copia = crearPdf([[...palabrasDePrueba(590, 3), ...palabrasDePrueba(10, 5)]]);
    await postular(copia, de('1713175071', copia));
    expect(await alertas()).toMatchObject([{ tipo: 'texto_parecido', codigo: 'CUE-001' }]);

    const distinta = crearPdf([palabrasDePrueba(600, 11)]);
    const { fin } = await postular(distinta, de('0926687856', distinta));
    expect(fin).toMatchObject({ codigo: 'CUE-003' });
    const [fila] = await filas("select alertas from postulaciones where codigo = 'CUE-003'");
    expect(fila?.alertas).toEqual([]);
  });
});

describe('correos de confirmación', () => {
  const registro = () => filas('select tipo, enviado_en, error from correos_log order by id');

  it('avisa a quien participa y lo anota', async () => {
    await postular(cuento);
    expect(correo.enviados.map(({ para }) => para)).toEqual(['diego@correo.com']);
    expect(correo.enviados[0]?.mensaje.asunto).toBe('Recibimos tu obra · CUE-001');
    const [anotado, ...otros] = await registro();
    expect(anotado).toMatchObject({ tipo: 'confirmacion_participante', error: null });
    expect(anotado?.enviado_en).toBeInstanceOf(Date);
    expect(otros).toHaveLength(0);
  });

  it('avisa también al representante, si dejó su correo', async () => {
    const datos = entradaMenor(poema);
    await postular(poema, {
      ...datos,
      representante: {
        ...(datos as never as { representante: object }).representante,
        correo: 'rosa@correo.com',
      },
    });
    expect(correo.enviados.map(({ para }) => para).sort()).toEqual([
      'diego@correo.com',
      'rosa@correo.com',
    ]);
    const suyo = correo.enviados.find(({ para }) => para === 'rosa@correo.com');
    expect(suyo?.mensaje.asunto).toBe('Recibimos la obra de Diego · POE-001');
  });

  it('repetir la confirmación no manda el correo otra vez', async () => {
    const { inicio } = await postular(cuento);
    const pedido = { id: inicio.id, token: inicio.token };
    expect(await confirmar(pedido, servicios)).toMatchObject({ correoEnviado: true });
    expect(correo.enviados).toHaveLength(1);
  });

  it('dos confirmaciones a la vez mandan un solo correo', async () => {
    const inicio = await iniciarBien(cuento);
    await subir(inicio, cuento);
    const pedido = { id: inicio.id, token: inicio.token };
    await Promise.all([confirmar(pedido, servicios), confirmar(pedido, servicios)]);
    expect(correo.enviados).toHaveLength(1);
  });

  it('si el correo falla, la obra queda recibida y el error se anota sin la dirección', async () => {
    correo.fallan.add('diego@correo.com');
    const { fin } = await postular(cuento);
    expect(fin).toMatchObject({ ok: true, codigo: 'CUE-001', correoEnviado: false });
    expect(await registro()).toEqual([
      { tipo: 'confirmacion_participante', enviado_en: null, error: 'EAUTH 535' },
    ]);
  });

  it('si falla el registro de correos, la obra queda recibida', async () => {
    const llamar: BasePrueba['llamar'] = (funcion, parametros) =>
      funcion === 'reservar_confirmacion'
        ? Promise.reject(new Error('sin migración'))
        : base.llamar(funcion, parametros);
    const inicio = await iniciarBien(cuento);
    await subir(inicio, cuento);
    const fin = await confirmar(
      { id: inicio.id, token: inicio.token },
      { ...servicios, base: { llamar } },
    );
    expect(fin).toMatchObject({ ok: true, codigo: 'CUE-001', correoEnviado: false });
  });
});

describe('limpiar', () => {
  it('borra solo las cargas abandonadas hace más de 2 horas', async () => {
    const { inicio: recibida } = await postular(cuento);
    const abandonada = await iniciarBien(poema, entradaMenor(poema));
    await subir(abandonada, poema);
    expect(await limpiar(servicios)).toBe(0);

    await base.pg.exec("update postulaciones set creado_en = now() - interval '121 minutes'");
    expect(await limpiar(servicios)).toBe(1);
    expect([...archivos.objetos.keys()]).toEqual([`obras/cuento/${recibida.id}.pdf`]);
    expect(await filas('select * from representantes')).toHaveLength(0);
  });
});

describe('permisos', () => {
  it.each(['anon', 'authenticated'])('%s no puede leer tablas ni usar funciones', async (rol) => {
    await base.pg.exec(`reset role; set role ${rol}`);
    try {
      for (const tabla of [
        'postulaciones',
        'representantes',
        'obras_texto',
        'contadores',
        'intentos',
        'correos_log',
      ]) {
        await expect(base.pg.query(`select * from ${tabla}`)).rejects.toThrow('permission denied');
      }
      for (const llamada of [
        "registrar_intento('a', 'b', 1, 1)",
        "iniciar_postulacion('{}', null)",
        "buscar_para_confirmar(gen_random_uuid(), 'x')",
        "confirmar_postulacion(gen_random_uuid(), 'x', 'x', 1, 1, 'x', '[]', 0.5)",
        'descartar_pendiente(gen_random_uuid())',
        'limpiar_pendientes(0)',
        'reservar_confirmacion(gen_random_uuid())',
        "registrar_correo(1, 'x')",
      ]) {
        await expect(base.pg.query(`select ${llamada}`)).rejects.toThrow('permission denied');
      }
    } finally {
      await base.pg.exec('reset role; set role service_role');
    }
  });

  it('todas las tablas tienen RLS y ninguna política', async () => {
    const tablas = await filas(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(tablas.length).toBeGreaterThanOrEqual(6);
    expect(tablas.every(({ relrowsecurity }) => relrowsecurity)).toBe(true);
    expect(await filas('select * from pg_policies')).toHaveLength(0);
  });
});
