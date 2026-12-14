import { describe, expect, it, vi } from 'vitest';
import { enviarPostulacion, SubidaRechazada, type Red } from './envio';

const inicio = { ok: true, id: 'id-1', token: 'tok', subida: { url: 'https://s3', campos: {} } };
const fin = {
  ok: true,
  codigo: 'CUE-014',
  confirmadoEn: '2026-12-13T20:42:00Z',
  correoEnviado: false,
};

function preparar(cambios: Partial<Red> = {}) {
  const servicios = {
    publicar: vi.fn(async (ruta: string) => (ruta.endsWith('iniciar') ? inicio : fin)),
    subir: vi.fn(async () => undefined),
    esperar: vi.fn(async () => undefined),
    ...cambios,
  };
  const avisos = { progreso: vi.fn(), reintento: vi.fn() };
  const enviar = () => enviarPostulacion({ dato: 1 }, new Blob(['x']), avisos, servicios);
  return { servicios, avisos, enviar };
}

const falla = (veces: number, error = new Error('red')) => {
  let quedan = veces;
  return vi.fn(async () => {
    if (quedan-- > 0) throw error;
  });
};

describe('enviarPostulacion', () => {
  it('inicia, sube y confirma con el id y el token recibidos', async () => {
    const { servicios, enviar } = preparar();
    expect(await enviar()).toEqual(fin);
    expect(servicios.publicar).toHaveBeenLastCalledWith('/api/postulaciones/confirmar', {
      id: 'id-1',
      token: 'tok',
    });
  });

  it('reintenta la subida hasta 3 veces y avisa cada una', async () => {
    const { avisos, servicios, enviar } = preparar({ subir: falla(3) });
    expect(await enviar()).toMatchObject({ ok: true });
    expect(avisos.reintento.mock.calls).toEqual([[1], [2], [3]]);
    expect(servicios.esperar).toHaveBeenNthCalledWith(1, 1000);
    expect(servicios.esperar).toHaveBeenNthCalledWith(3, 4000);
  });

  it('se rinde después del tercer reintento, sin confirmar', async () => {
    const { servicios, enviar } = preparar({ subir: falla(4) });
    expect(await enviar()).toEqual({ ok: false, error: 'conexion' });
    expect(servicios.publicar).toHaveBeenCalledTimes(1);
  });

  it('no insiste si S3 rechaza el archivo', async () => {
    const { servicios, enviar } = preparar({ subir: falla(9, new SubidaRechazada('400')) });
    expect(await enviar()).toEqual({ ok: false, error: 'conexion' });
    expect(servicios.subir).toHaveBeenCalledTimes(1);
  });

  it('devuelve el motivo si la API no acepta la postulación, sin subir nada', async () => {
    const { servicios, enviar } = preparar({
      publicar: vi.fn(async () => ({ ok: false, error: 'repetida' })),
    });
    expect(await enviar()).toEqual({ ok: false, error: 'repetida' });
    expect(servicios.subir).not.toHaveBeenCalled();
  });

  it('no repite "iniciar" si se corta la conexión', async () => {
    const publicar = vi.fn(async () => {
      throw new Error('red');
    });
    expect(await preparar({ publicar }).enviar()).toEqual({ ok: false, error: 'conexion' });
    expect(publicar).toHaveBeenCalledTimes(1);
  });
});
