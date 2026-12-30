// "Voy" y calendario sin backend: los planes se guardan solo en este dispositivo.
import { FECHA } from './evento.mjs';
import { sumarDias } from './agenda-filtro.mjs';

const CAMPOS = ['url', 'nombre', 'inicio', 'fin', 'ciudad', 'fuente'];
const esPlan = (p) => Boolean(p) && CAMPOS.every((c) => typeof p[c] === 'string')
  && p.url.startsWith('https://') && p.nombre !== '' && FECHA.test(p.inicio) && FECHA.test(p.fin);

export const clave = (e) => `${e.url} ${e.inicio}`;

// Lo guardado puede venir dañado o editado a mano: solo pasa lo que tiene forma de plan.
// Los que ya terminaron se olvidan.
export function leerPlanes(texto, hoy) {
  let datos;
  try { datos = JSON.parse(texto); } catch { return []; }
  if (!Array.isArray(datos)) return [];
  return datos.filter((p) => esPlan(p) && p.fin >= hoy).sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export function alternar(planes, e) {
  const sin = planes.filter((p) => clave(p) !== clave(e));
  if (sin.length < planes.length) return sin;
  const plan = Object.fromEntries(CAMPOS.map((c) => [c, String(e[c] ?? (c === 'fuente' ? 'Tuboleta' : ''))]));
  return [...planes, plan].sort((a, b) => a.inicio.localeCompare(b.inicio));
}

const escapar = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const compacta = (iso) => iso.replaceAll('-', '');

// Líneas de máximo 75 octetos (RFC 5545 §3.1), sin partir un carácter
function doblar(linea) {
  const bytes = new TextEncoder();
  let salida = '';
  let largo = 0;
  for (const letra of linea) {
    const n = bytes.encode(letra).length;
    if (largo + n > 75) { salida += '\r\n '; largo = 1; }
    salida += letra;
    largo += n;
  }
  return salida;
}

// Evento de día completo con aviso la víspera. Lo que dura más de una semana (temporadas,
// exposiciones) se anota en un solo día, para no llenar el calendario durante meses.
export function ics(e, hoy, ahora = new Date()) {
  const corto = e.fin <= sumarDias(e.inicio, 6);
  const desde = !corto && e.inicio < hoy ? hoy : e.inicio;
  const hasta = sumarDias(corto ? e.fin : desde, 1); // DTEND no se incluye
  const detalle = [e.fin === e.inicio ? '' : `Hasta el ${e.fin}.`, `Fuente: ${e.fuente || 'Tuboleta'}`, e.url]
    .filter(Boolean).join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CityStream//Agenda//ES',
    'BEGIN:VEVENT',
    `UID:${encodeURIComponent(clave(e))}@citystream.tech`,
    `DTSTAMP:${ahora.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${compacta(desde)}`,
    `DTEND;VALUE=DATE:${compacta(hasta)}`,
    `SUMMARY:${escapar(e.nombre)}`,
    `LOCATION:${escapar(e.ciudad)}`,
    `DESCRIPTION:${escapar(detalle)}`,
    `URL:${e.url.replace(/[\r\n]/g, '')}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapar(e.nombre)}`,
    'TRIGGER:-PT15H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(doblar).join('\r\n');
}
