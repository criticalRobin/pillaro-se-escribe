/** Correos de confirmación. Nada de aquí puede invalidar una postulación ya recibida. */
import type { BaseDatos } from '../base-datos';
import type { Correo } from '../correo';
import { confirmacionParticipante, confirmacionRepresentante, type Obra } from './confirmacion';

interface Reserva {
  /** ¿Ya salió antes el correo a quien participa? */
  enviado: boolean;
  correos: {
    id: number;
    tipo: 'confirmacion_participante' | 'confirmacion_representante';
    para: string;
    nombres: string;
  }[];
  /** Solo llega cuando hay correos por enviar. */
  obra?: Obra;
}

const PLANTILLAS = {
  confirmacion_participante: confirmacionParticipante,
  confirmacion_representante: confirmacionRepresentante,
};

/** Solo el nombre y el código del error: su mensaje puede incluir datos personales. */
function motivo(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  return 'codigo' in error ? String(error.codigo) : error.name;
}

/** Envía los correos que falten. Devuelve si el de quien participa salió. */
export async function avisarRecepcion(
  id: string,
  { base, correo, sitio }: { base: BaseDatos; correo: Correo; sitio: string | null },
): Promise<boolean> {
  try {
    const reserva = await base.llamar<Reserva | null>('reservar_confirmacion', { p_id: id });
    if (!reserva?.obra) return reserva?.enviado ?? false;
    const { obra, correos } = reserva;

    const resultados = await Promise.all(
      correos.map(async ({ id: p_correo, tipo, para, nombres }) => {
        let falla: string | null = null;
        try {
          await correo.enviar(para, PLANTILLAS[tipo](obra, nombres, sitio));
        } catch (error) {
          falla = motivo(error);
          console.error(`[correos] ${tipo}: ${falla}`);
        }
        // Si no se pudo anotar, el correo salió igual.
        await base
          .llamar('registrar_correo', { p_correo, p_error: falla })
          .catch((error: unknown) => console.error(`[correos] sin anotar: ${motivo(error)}`));
        return tipo === 'confirmacion_participante' && falla === null;
      }),
    );
    return resultados.includes(true);
  } catch (error) {
    console.error(`[correos] ${motivo(error)}`);
    return false;
  }
}
