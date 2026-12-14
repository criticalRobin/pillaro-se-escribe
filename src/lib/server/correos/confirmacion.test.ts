import { describe, expect, it } from 'vitest';
import { CORREO_CONTACTO } from '../../../config/concurso';
import { confirmacionParticipante, confirmacionRepresentante, type Obra } from './confirmacion';

const SITIO = 'https://sitio.prueba';

const obra: Obra = {
  codigo: 'POE-031',
  categoria: 'poesia',
  titulo: 'Cuernos de enero',
  seudonimo: 'Pluma de Fuego',
  confirmado_en: '2026-12-13T20:42:00Z',
  nombres: 'Camila Andrea',
  apellidos: 'Sánchez Llerena',
};

describe('correo a quien participa', () => {
  const mensaje = confirmacionParticipante(obra, obra.nombres, SITIO);

  it('lleva los datos de la obra en HTML y en texto plano', () => {
    for (const version of [mensaje.html, mensaje.texto]) {
      for (const dato of [
        '¡Hola, Camila! Recibimos tu obra.',
        'POE-031',
        'Cuernos de enero',
        'Poesía · Jóvenes escritores',
        'Pluma de Fuego',
        '13 de diciembre de 2026, 15:42',
        'envío es definitivo',
        CORREO_CONTACTO,
      ]) {
        expect(version).toContain(dato);
      }
    }
  });

  it('no deja variables CSS ni textos sin llenar', () => {
    expect(mensaje.html).not.toMatch(/var\(|\drem|undefined|\[object/);
    expect(mensaje.texto).not.toMatch(/[{}<>]|undefined/);
  });

  it('adjunta la pluma que muestra el encabezado', () => {
    const [pluma] = mensaje.imagenes;
    expect(mensaje.html).toContain(`cid:${pluma?.cid}`);
    expect(pluma?.datos).toMatch(/^data:image\/png;base64,/);
  });
});

it('escapa lo que escribe la persona y no lo toma como parte de la plantilla', () => {
  const titulo = '<img src=x onerror="alert(1)"> & var(--no-existe) {codigo} $&';
  const { html, texto } = confirmacionParticipante({ ...obra, titulo }, obra.nombres, SITIO);
  expect(html).not.toContain('<img src=x');
  expect(html).toContain(
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; var(--no-existe) {codigo} $&amp;',
  );
  expect(texto).toContain(titulo);
});

it('el correo al representante nombra a ambas personas', () => {
  const { asunto, html } = confirmacionRepresentante(obra, 'Rosa Elena Llerena Toapanta', SITIO);
  expect(asunto).toBe('Recibimos la obra de Camila · POE-031');
  expect(html).toContain('¡Hola, Rosa! Recibimos la obra de Camila.');
  expect(html).toContain('representante legal de Camila Andrea Sánchez Llerena.');
  expect(html).toContain(`escríbenos a ${CORREO_CONTACTO}.`);
});

it('enlaza las bases solo si se conoce la dirección del sitio', () => {
  const con = confirmacionParticipante(obra, obra.nombres, SITIO);
  expect(con.html).toContain('href="https://sitio.prueba/bases"');
  expect(con.texto).toContain('Ver las bases: https://sitio.prueba/bases');
  const sin = confirmacionParticipante(obra, obra.nombres, null);
  expect(sin.html + sin.texto).not.toContain('Ver las bases');
});
